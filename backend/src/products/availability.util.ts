/**
 * Single source of truth for product availability.
 *
 * In the database, `isAvailable` represents the seller's explicit on/off flag
 * (defaults to true so a product created with stock 0 automatically becomes
 * available once restocked, unless the seller explicitly turned it off).
 */
export function isProductAvailable(product: {
  isAvailable: boolean;
  stock: number;
  deletedAt: Date | null;
}): boolean {
  return product.deletedAt === null && product.isAvailable && product.stock > 0;
}

export function withComputedAvailability<
  T extends { isAvailable: boolean; stock: number; deletedAt: Date | null },
>(product: T): T & { available: boolean } {
  return {
    ...product,
    available: isProductAvailable(product),
  };
}
