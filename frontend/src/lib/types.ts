export type UserRole = 'SELLER' | 'CUSTOMER';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface ProductImage {
  id: string;
  filename: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceIdr: number;
  stock: number;
  isAvailable: boolean;
  available: boolean;
  sellerId: string;
  seller: { id: string; name: string };
  categoryId: string;
  category: Category;
  images: ProductImage[];
  unitsSold?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
