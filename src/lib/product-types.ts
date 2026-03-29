/**
 * Canonical Product Types
 * 
 * The only allowed product types are:
 * - physical: Physical goods that can be stocked and shipped
 * - service: Labor or professional services
 * - digital: Downloadable files or digital content
 * - fee: Additional charges, surcharges, or administrative fees
 */

export const PRODUCT_TYPES = ['physical', 'service', 'digital', 'fee'] as const
export type ProductType = typeof PRODUCT_TYPES[number]

// Legacy types that should be mapped to 'physical'
const LEGACY_PHYSICAL_TYPES = ['product', 'products']

/**
 * Normalizes a product type, mapping legacy types to canonical types.
 * 
 * @param type - The product type from the database
 * @returns The canonical product type
 */
export function normalizeProductType(type: string): ProductType {
  if (LEGACY_PHYSICAL_TYPES.includes(type)) {
    return 'physical'
  }
  if (PRODUCT_TYPES.includes(type as ProductType)) {
    return type as ProductType
  }
  // Default to 'physical' for unknown types
  return 'physical'
}

/**
 * Validates if a type is a valid canonical product type.
 * 
 * @param type - The type to validate
 * @returns True if the type is valid
 */
export function isValidProductType(type: string): type is ProductType {
  return PRODUCT_TYPES.includes(type as ProductType)
}

/**
 * Product type configuration for UI display
 */
export const PRODUCT_TYPE_CONFIG = {
  physical: {
    label: 'Physical',
    description: 'Physical goods that can be stocked and shipped',
    examples: ['Electronics', 'Clothing', 'Auto parts', 'Office supplies', 'Food items'],
  },
  service: {
    label: 'Service',
    description: 'Labor or professional services billed by time or project',
    examples: ['Consulting', 'Repairs', 'Installation', 'Maintenance', 'Design work'],
  },
  digital: {
    label: 'Digital',
    description: 'Downloadable files or digital content delivered electronically',
    examples: ['E-books', 'Software', 'Music/Audio', 'Templates', 'Online courses'],
  },
  fee: {
    label: 'Fee',
    description: 'Additional charges, surcharges, or administrative fees',
    examples: ['Shipping fee', 'Rush fee', 'Setup fee', 'Late payment fee', 'Processing fee'],
  },
} as const
