import { isProductAvailable, withComputedAvailability } from './availability.util';

describe('availability util', () => {
  it('marks product available only when not deleted, enabled, and stock > 0', () => {
    expect(
      isProductAvailable({ isAvailable: true, stock: 5, deletedAt: null }),
    ).toBe(true);
    expect(
      isProductAvailable({ isAvailable: true, stock: 0, deletedAt: null }),
    ).toBe(false);
    expect(
      isProductAvailable({ isAvailable: false, stock: 5, deletedAt: null }),
    ).toBe(false);
    expect(
      isProductAvailable({ isAvailable: true, stock: 5, deletedAt: new Date() }),
    ).toBe(false);
  });

  it('adds computed available property without mutating input', () => {
    const input = { id: '1', isAvailable: true, stock: 0, deletedAt: null };
    const result = withComputedAvailability(input);
    expect(result.available).toBe(false);
    expect(input).not.toHaveProperty('available');
  });
});
