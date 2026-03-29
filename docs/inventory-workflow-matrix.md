# Inventory Workflow Matrix

> Generated from full codebase audit. This documents every inventory-affecting operation, its effects, and safety guarantees.
> Last updated: 2026-02-14

---

## Source Type Policy

`source_type` identifies **which workflow module** created a movement. `reason` describes **the kind of change** within that workflow. `movement_type` is always `'increase'` or `'decrease'`.

| source_type   | Workflow module | Typical reasons | source_id points to |
|---------------|----------------|-----------------|---------------------|
| `invoice`     | Invoice lifecycle (sent, cancelled, refunded, deleted) | `invoice_sent`, `invoice_cancelled`, `invoice_refunded`, `invoice_deleted` | `invoices.id` |
| `receipt`     | Shipment receive | `receive` | `inventory_receipts.id` |
| `transfer`    | Stock transfer between locations | `transfer` | Shared transfer UUID (links the decrease + increase pair) |
| `manual`      | Manual stock adjustment | `adjustment` | Optional external reference |
| `receive`     | Direct single-product receive | `receive` | Optional external reference |
| `stock_take`  | Stock take posting adjustments | `stock_take` | `stock_takes.id` |

**Rules:**
- `source_type` values are stable identifiers. Do not rename them without a data migration.
- Every movement row MUST have `source_type` set. Legacy rows (pre-location migration) have `source_type = 'invoice'` backfilled.
- `source_id` enables traceability: given any movement, you can find the originating entity.

---

## Timestamp Policy

`inventory_movements.created_at` is the **effective timestamp** for all movement queries. There is no separate `occurred_at` or `movement_date` column.

- `created_at` is set to `CURRENT_TIMESTAMP` at INSERT time (SQLite UTC).
- `stock_takes.started_at` is also `CURRENT_TIMESTAMP` at creation.
- The "movements during count" detection query uses `m.created_at >= st.started_at` — both are UTC, so comparison is consistent.
- Deep-links from stock take detail to the movements page pass `after={started_at}` as a URL parameter, which initializes the date-from filter.

---

## Workflow Matrix

### 1. Shipments

| Event | Tables Changed | Location Affected | Source Linking | Idempotency |
|-------|---------------|-------------------|---------------|-------------|
| **Receive Shipment** (posted) | `inventory_movements` (+increase), `inventory_balances` (+qty), `products.stock_on_hand`, `inventory_receipts`, `inventory_receipt_items` | `location_id_to` = target location | `source_type='receipt'`, `source_id=receipt_id` | One receipt = one set of movements; created in a single transaction |
| **Archive shipment** | `inventory_receipts.archived_at`, `inventory_receipts.status='archived'` | None | N/A | **Does NOT affect stock** — soft-hide only |
| **Unarchive shipment** | `inventory_receipts.archived_at=NULL`, `status='completed'` | None | N/A | **Does NOT affect stock** — restore visibility only |
| **Delete shipment** | Deletes: `inventory_movements` (WHERE source_type='receipt' AND source_id=receipt_id), `inventory_receipt_items`, `inventory_receipts`. Reverses: `inventory_balances` (-qty per item), `products.stock_on_hand` | Original `location_id` from receipt header | N/A | Full transaction; reverses all balances then deletes |

### 2. Invoices

| Event | Tables Changed | Location Affected | Source Linking | Idempotency |
|-------|---------------|-------------------|---------------|-------------|
| **Draft → Sent** | `inventory_movements` (+decrease per tracked item), `inventory_balances` (-qty), `products.stock_on_hand` | Per-product via `stockSelections` map; fallback to default location. Location stored in `location_id_from`. | `source_type='invoice'`, `source_id=invoice_id`, `invoice_id`, `invoice_item_id` | `getInvoiceStockState()` checks `isCurrentlyDecreased`; skips if already decreased |
| **Sent → Paid** | `invoices.status_id` only | None | N/A | **No stock change** — already decreased at Sent |
| **Sent → Cancelled** | `inventory_movements` (+increase reversal), `inventory_balances` (+qty), `products.stock_on_hand` | Restores to **original locations** read from `location_id_from` on the original decrease movements — never recomputed | `source_type='invoice'`, `source_id=invoice_id` | Only reverses outstanding net amount; tracks already-restored via increase movements |
| **Sent → Refunded** (with restock) | Same as Cancelled reversal | Same — restores to **original decrease locations** | `source_type='invoice'`, `source_id=invoice_id` | Same net-outstanding check |
| **Sent → Refunded** (no restock) | `invoices.status_id` only | None | N/A | **No stock change** |
| **Paid → Refunded** (with restock) | Same as Cancelled reversal | Same — restores to **original decrease locations** | `source_type='invoice'` | Same net-outstanding check |
| **Paid → Cancelled** | Same as Sent → Cancelled | Same | Same | Same |
| **Delete invoice** | Reverses all decrease movements, deletes invoice + items | Original locations from movements | N/A | Full transaction via `deleteInvoice()` |

**Restoration location guarantee:** `reverseStockDecrease()` reads `location_id_from` from the original decrease movement rows and creates increase movements with `location_id_to` set to that same location. It never recomputes or guesses locations. The default location fallback (`defaultLoc.id`) only applies if `location_id_from` was NULL in the original movement — which only occurs for legacy pre-location data.

**Invoice location selection:** `stockSelections` parameter (product_id → location_id map) is passed to `changeInvoiceStatus()` → `applyStockDecrease()`. The `StockLocationSelector` UI component allows per-product location overrides at the time of status change. Falls back to the business default location if not specified.

### 3. Manual Inventory Actions

| Event | Tables Changed | Location Affected | Source Linking | Idempotency |
|-------|---------------|-------------------|---------------|-------------|
| **Receive stock** (direct) | `inventory_movements` (+increase), `inventory_balances` (+qty), `products.stock_on_hand` | `location_id_to` = target | `source_type='receive'`, `source_id` = optional | No built-in dedup; each call creates a new movement |
| **Transfer stock** | `inventory_movements` (2 rows: decrease from A + increase to B), `inventory_balances` (both locations) | `location_id_from` and `location_id_to` | `source_type='transfer'`, shared `source_id` (UUID linking the pair) | Validates sufficient stock at source before proceeding |
| **Adjust stock** | `inventory_movements` (1 row: increase or decrease), `inventory_balances`, `products.stock_on_hand` | Single location | `source_type='manual'`, `source_id` = optional | No built-in dedup; each call creates a new movement |

### 4. Stock Take

| Event | Tables Changed | Location Affected | Source Linking | Idempotency |
|-------|---------------|-------------------|---------------|-------------|
| **Create stock take** | `stock_takes`, `stock_take_items` (snapshot `expected_qty` from current `inventory_balances` at creation time) | Snapshots the specified location | N/A | Blocked if another in-progress stock take exists for the same location |
| **Edit counts** (in progress) | `stock_take_items.counted_qty`, `discrepancy_qty` | N/A (no balance change) | N/A | Only allowed while `status = 'in_progress'` |
| **Post stock take** | `inventory_movements` (adjustments per discrepancy), `inventory_balances`, `products.stock_on_hand`, `stock_takes.status='posted'` | Stock take's `location_id` | `source_type='stock_take'`, `source_id=stock_take_id` | Checks `status !== 'posted'` before posting; API returns 409 if already posted |
| **Cancel stock take** | `stock_takes.status='canceled'` | None | N/A | No stock change; API returns 409 if posted |
| **Recount** | Creates NEW `stock_takes` + `stock_take_items` with fresh snapshot; links via `recount_of` | New snapshot of same location | N/A | Original remains locked; new stock take is independent |

**Posting behavior:** Posting sets system stock to the counted quantities (via adjustment movements equal to `counted_qty - expected_qty`). If stock moved at this location during the count, the expected snapshot may be outdated. The UI warns about this and recommends Recount if accuracy is critical.

---

## Policy Decision: Stock Take In Progress + Concurrent Inventory Changes

### Chosen: Option 1 — Soft Lock + Warning

**Rationale:**
1. Invoices select location per product at status-change time (not creation). Blocking invoice sends during a stock take would be disruptive and complex to enforce.
2. Shipment receives and transfers are normal operations that shouldn't be blocked by a count.
3. Posting sets system stock to the counted quantities. If stock moved during the count, the expected snapshot is outdated and adjustments may cause drift. The UI warns about this and recommends Recount to avoid confusion.
4. The key requirement is **transparency**: users must know if inventory changed during the count so they can decide to post as-is or recount.

**Implementation:**
- When a stock take is in progress at location L, all other inventory operations continue normally.
- The stock take detail page shows an orange warning banner if movements occurred at L after `started_at` (excluding the stock take's own posting movements).
- The banner reads: "Inventory changed during this count: N movements" with a "View movements →" link.
- The detail page shows "Expected snapshot taken at {started_at}" for transparency.
- On posting, if movements exist since start, the confirmation dialog shows an additional orange warning: "Inventory changed during this count — N movements occurred... If this is a concern, cancel and use Recount instead."
- The user can always use "Recount" to start fresh with updated expected quantities.

**Why not Option 2 (Hard Lock)?**
- Invoice location selection is per-product and chosen at status-change time — hard-locking a location would require deep integration into the invoice workflow.
- Other business operations (receives, transfers) would be blocked, which is operationally unacceptable.
- The complexity/benefit ratio is poor: Option 1 gives full transparency with minimal disruption.

---

## Idempotency & Safety Summary

| Operation | Guard | Error Code |
|-----------|-------|-----------|
| Post stock take (already posted) | `status === 'posted'` check | 409 |
| Edit posted stock take | `status === 'posted'` check on PATCH/PUT | 409 |
| Cancel posted stock take | `status === 'posted'` check | 409 |
| Reopen posted stock take | `status === 'posted'` check | 409 |
| Invoice decrease (already decreased) | `getInvoiceStockState().isCurrentlyDecreased` | Skip silently |
| Invoice restore (not decreased) | `!isCurrentlyDecreased` | Skip silently |
| Invoice restore locations | Reads `location_id_from` from original decrease movements | N/A (never recomputes) |
| Receipt receive | Single transaction, no re-receive | N/A |
| Receipt delete | Full reversal in transaction | N/A |
| Archive/unarchive receipt | No stock effect | N/A |
| Transfer | Validates sufficient stock | 400 throw |
