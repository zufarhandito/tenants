/**
 * Dummy tax settings — the shapes the API will return, so swapping these for
 * real fetches is a change of source and nothing else.
 *
 *   TAX_PROFILE      →  GET /outlets/:id/tax-profile, fetched once at launch
 *   taxCategoryFor() →  the `tax_category` object the product response carries
 *
 * No rate is written in the app's code. Every number below is data, exactly as
 * it will be a row in `tax_categories`, because rates change by regulation.
 */
import type { TaxCategory, TaxProfile } from '@backsite/shared';

import type { Product, ProductCategory } from './products';

/**
 * Tenant-level settings. Indonesian retail shelves quote prices with the tax
 * already inside, so `price_includes_tax` is true and the total does not move
 * when the tax line appears. Flip `collects_vat` to false to see the non-PKP
 * behaviour: every tax number goes to zero and the row disappears.
 */
export const TAX_PROFILE: TaxProfile = {
  collects_vat: true,
  price_includes_tax: true,
  rounding_to: 100,
};

/**
 * The `tax_categories` rows. `PPN_12_DPP_11_12` is the current scheme: a 12%
 * rate applied to 11/12 of the base, which collects an effective 11%.
 */
export const TAX_CATEGORIES: Record<string, TaxCategory> = {
  'tc-ppn-12': {
    id: 'tc-ppn-12',
    name: 'PPN 12%',
    rate: 0.12,
    dpp_multiplier: 1,
  },
  'tc-ppn-12-dpp-11-12': {
    id: 'tc-ppn-12-dpp-11-12',
    name: 'PPN 12% (DPP 11/12)',
    rate: 0.12,
    dpp_multiplier: 11 / 12,
  },
};

/**
 * Which category each product falls in. Staples and fresh produce are exempt —
 * `null` means no tax on that line, which is a different thing from a zero
 * rate and is why `tax_category_id` is nullable.
 *
 * The real product response carries its own `tax_category`; this stands in for
 * the `products.tax_category_id` column until there is one.
 */
const CATEGORY_TAX: Record<ProductCategory, string | null> = {
  Sembako: null,
  'Sayur & Bumbu': null,
  'Makanan Instan': 'tc-ppn-12-dpp-11-12',
  Minuman: 'tc-ppn-12-dpp-11-12',
  Kebersihan: 'tc-ppn-12-dpp-11-12',
  Lainnya: 'tc-ppn-12-dpp-11-12',
};

/** The tax category for a product, or `null` when the product is not taxed. */
export function taxCategoryFor(product: Product): TaxCategory | null {
  const id = CATEGORY_TAX[product.category];
  return id ? (TAX_CATEGORIES[id] ?? null) : null;
}

/** Same lookup from a product id, for order lines that only carry the id. */
export function taxCategoryForProductId(
  products: Product[],
  productId: string
): TaxCategory | null {
  const product = products.find((candidate) => candidate.id === productId);
  return product ? taxCategoryFor(product) : null;
}
