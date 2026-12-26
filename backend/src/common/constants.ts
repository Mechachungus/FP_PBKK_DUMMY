export const ROLES = ['SELLER', 'CUSTOMER'] as const;
export type UserRole = (typeof ROLES)[number];
