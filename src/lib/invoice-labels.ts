export type InvoiceLanguage = "en" | "cs" | "pl" | "de" | "sk" | "es" | "fr" | "it"

export interface InvoiceLabels {
  invoice: string
  invoiceNumber: string
  billedBy: string
  billedTo: string
  dateIssued: string
  dueDate: string
  item: string
  qty: string
  cost: string
  total: string
  subtotal: string
  tax: string
  discount: string
  paymentMethod: string
  note: string
  bankDetails: string
  noItemsYet: string
}

const labels: Record<InvoiceLanguage, InvoiceLabels> = {
  en: {
    invoice: "Invoice",
    invoiceNumber: "Invoice Number",
    billedBy: "Billed by",
    billedTo: "Billed to",
    dateIssued: "Date Issued",
    dueDate: "Due Date",
    item: "Item",
    qty: "QTY",
    cost: "Cost",
    total: "Total",
    subtotal: "Subtotal",
    tax: "Tax",
    discount: "Discount",
    paymentMethod: "Payment Method",
    note: "Note",
    bankDetails: "Bank Details",
    noItemsYet: "No items added yet",
  },
  cs: {
    invoice: "Faktura",
    invoiceNumber: "Číslo faktury",
    billedBy: "Dodavatel",
    billedTo: "Odběratel",
    dateIssued: "Datum vystavení",
    dueDate: "Datum splatnosti",
    item: "Položka",
    qty: "Množství",
    cost: "Cena",
    total: "Celkem",
    subtotal: "Mezisoučet",
    tax: "DPH",
    discount: "Sleva",
    paymentMethod: "Způsob platby",
    note: "Poznámka",
    bankDetails: "Bankovní spojení",
    noItemsYet: "Zatím nebyly přidány žádné položky",
  },
  pl: {
    invoice: "Faktura",
    invoiceNumber: "Numer faktury",
    billedBy: "Sprzedawca",
    billedTo: "Nabywca",
    dateIssued: "Data wystawienia",
    dueDate: "Termin płatności",
    item: "Pozycja",
    qty: "Ilość",
    cost: "Cena",
    total: "Razem",
    subtotal: "Suma częściowa",
    tax: "Podatek",
    discount: "Rabat",
    paymentMethod: "Metoda płatności",
    note: "Uwaga",
    bankDetails: "Dane bankowe",
    noItemsYet: "Nie dodano jeszcze żadnych pozycji",
  },
  de: {
    invoice: "Rechnung",
    invoiceNumber: "Rechnungsnummer",
    billedBy: "Rechnungssteller",
    billedTo: "Rechnungsempfänger",
    dateIssued: "Ausstellungsdatum",
    dueDate: "Fälligkeitsdatum",
    item: "Position",
    qty: "Menge",
    cost: "Preis",
    total: "Gesamt",
    subtotal: "Zwischensumme",
    tax: "Steuer",
    discount: "Rabatt",
    paymentMethod: "Zahlungsart",
    note: "Hinweis",
    bankDetails: "Bankverbindung",
    noItemsYet: "Noch keine Positionen hinzugefügt",
  },
  sk: {
    invoice: "Faktúra",
    invoiceNumber: "Číslo faktúry",
    billedBy: "Dodávateľ",
    billedTo: "Odberateľ",
    dateIssued: "Dátum vystavenia",
    dueDate: "Dátum splatnosti",
    item: "Položka",
    qty: "Množstvo",
    cost: "Cena",
    total: "Celkom",
    subtotal: "Medzisúčet",
    tax: "DPH",
    discount: "Zľava",
    paymentMethod: "Spôsob platby",
    note: "Poznámka",
    bankDetails: "Bankové spojenie",
    noItemsYet: "Zatiaľ neboli pridané žiadne položky",
  },
  es: {
    invoice: "Factura",
    invoiceNumber: "Número de factura",
    billedBy: "Facturado por",
    billedTo: "Facturado a",
    dateIssued: "Fecha de emisión",
    dueDate: "Fecha de vencimiento",
    item: "Artículo",
    qty: "Cant.",
    cost: "Precio",
    total: "Total",
    subtotal: "Subtotal",
    tax: "Impuesto",
    discount: "Descuento",
    paymentMethod: "Método de pago",
    note: "Nota",
    bankDetails: "Datos bancarios",
    noItemsYet: "Aún no se han añadido artículos",
  },
  fr: {
    invoice: "Facture",
    invoiceNumber: "Numéro de facture",
    billedBy: "Émise par",
    billedTo: "Facturée à",
    dateIssued: "Date d'émission",
    dueDate: "Date d'échéance",
    item: "Article",
    qty: "Qté",
    cost: "Prix",
    total: "Total",
    subtotal: "Sous-total",
    tax: "Taxe",
    discount: "Remise",
    paymentMethod: "Mode de paiement",
    note: "Note",
    bankDetails: "Coordonnées bancaires",
    noItemsYet: "Aucun article ajouté pour le moment",
  },
  it: {
    invoice: "Fattura",
    invoiceNumber: "Numero fattura",
    billedBy: "Emessa da",
    billedTo: "Fatturata a",
    dateIssued: "Data di emissione",
    dueDate: "Data di scadenza",
    item: "Articolo",
    qty: "Qtà",
    cost: "Prezzo",
    total: "Totale",
    subtotal: "Subtotale",
    tax: "IVA",
    discount: "Sconto",
    paymentMethod: "Metodo di pagamento",
    note: "Nota",
    bankDetails: "Coordinate bancarie",
    noItemsYet: "Nessun articolo aggiunto",
  },
}

export function getInvoiceLabels(language: string): InvoiceLabels {
  return labels[language as InvoiceLanguage] || labels.en
}

// Status translations for watermark display
const statusTranslations: Record<InvoiceLanguage, Record<string, string>> = {
  en: { draft: "Draft", sent: "Sent", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled", pending: "Pending", partial: "Partial" },
  cs: { draft: "Koncept", sent: "Odesláno", paid: "Zaplaceno", overdue: "Po splatnosti", cancelled: "Zrušeno", pending: "Čeká", partial: "Částečně" },
  pl: { draft: "Szkic", sent: "Wysłano", paid: "Zapłacono", overdue: "Zaległe", cancelled: "Anulowano", pending: "Oczekuje", partial: "Częściowo" },
  de: { draft: "Entwurf", sent: "Gesendet", paid: "Bezahlt", overdue: "Überfällig", cancelled: "Storniert", pending: "Ausstehend", partial: "Teilweise" },
  sk: { draft: "Koncept", sent: "Odoslané", paid: "Zaplatené", overdue: "Po splatnosti", cancelled: "Zrušené", pending: "Čaká", partial: "Čiastočne" },
  es: { draft: "Borrador", sent: "Enviada", paid: "Pagada", overdue: "Vencida", cancelled: "Cancelada", pending: "Pendiente", partial: "Parcial" },
  fr: { draft: "Brouillon", sent: "Envoyée", paid: "Payée", overdue: "En retard", cancelled: "Annulée", pending: "En attente", partial: "Partiel" },
  it: { draft: "Bozza", sent: "Inviata", paid: "Pagata", overdue: "Scaduta", cancelled: "Annullata", pending: "In attesa", partial: "Parziale" },
}

export function getTranslatedStatus(statusName: string, language: string): string {
  const lang = (language || "en") as InvoiceLanguage
  const translations = statusTranslations[lang] || statusTranslations.en
  const key = statusName.toLowerCase().trim()
  return translations[key] || statusName
}

// Unit label translations
const unitTranslations: Record<InvoiceLanguage, Record<string, string>> = {
  en: {},
  cs: { pcs: "ks", hrs: "hod", kg: "kg", m: "m", l: "l", units: "ks", pieces: "ks", hours: "hod" },
  sk: { pcs: "ks", hrs: "hod", kg: "kg", m: "m", l: "l", units: "ks", pieces: "ks", hours: "hod" },
  pl: { pcs: "szt.", hrs: "godz.", kg: "kg", m: "m", l: "l", units: "szt.", pieces: "szt.", hours: "godz." },
  de: { pcs: "Stk.", hrs: "Std.", kg: "kg", m: "m", l: "l", units: "Stk.", pieces: "Stk.", hours: "Std." },
  es: { pcs: "uds.", hrs: "hrs", kg: "kg", m: "m", l: "l", units: "uds.", pieces: "uds.", hours: "hrs" },
  fr: { pcs: "pcs", hrs: "hrs", kg: "kg", m: "m", l: "l", units: "pcs", pieces: "pcs", hours: "hrs" },
  it: { pcs: "pz.", hrs: "ore", kg: "kg", m: "m", l: "l", units: "pz.", pieces: "pz.", hours: "ore" },
}

export function getTranslatedUnit(unit: string, language: string): string {
  const lang = (language || "en") as InvoiceLanguage
  const translations = unitTranslations[lang] || unitTranslations.en
  const key = unit.toLowerCase().trim()
  return translations[key] || unit
}

export const SUPPORTED_LANGUAGES: { code: InvoiceLanguage; name: string }[] = [
  { code: "en", name: "English" },
  { code: "cs", name: "Čeština (Czech)" },
  { code: "sk", name: "Slovenčina (Slovak)" },
  { code: "pl", name: "Polski (Polish)" },
  { code: "de", name: "Deutsch (German)" },
  { code: "es", name: "Español (Spanish)" },
  { code: "fr", name: "Français (French)" },
  { code: "it", name: "Italiano (Italian)" },
]
