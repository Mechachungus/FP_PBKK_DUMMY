import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiFetch, readApiError } from '@/lib/api';
import { formatIdr, getImageUrl } from '@/lib/format';
import { Product } from '@/lib/types';

export default function SellerProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMine = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/products/mine');
      if (!res.ok) {
        throw new Error(await readApiError(res, 'Failed to load products'));
      }
      setProducts((await res.json()) as Product[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"? Existing orders will be kept.`)) {
      return;
    }

    const res = await apiFetch(`/products/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError(await readApiError(res, 'Failed to delete product'));
      return;
    }
    void loadMine();
  };

  return (
    <ProtectedRoute roles={['SELLER']}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">My Products</h1>
        <Link href="/seller/products/new" className="btn btn-success">
          + New Product
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : products.length === 0 ? (
        <div className="alert alert-info">
          You have not added any products yet.
        </div>
      ) : (
        <div className="table-responsive bg-white rounded shadow-sm">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Image</th>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td style={{ width: 64 }}>
                    {product.images[0] ? (
                      <img
                        src={getImageUrl(product.images[0].filename)}
                        alt={product.name}
                        className="rounded"
                        style={{ width: 48, height: 48, objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        className="rounded bg-light text-muted small d-flex align-items-center justify-content-center"
                        style={{ width: 48, height: 48 }}
                      >
                        N/A
                      </div>
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/products/${product.id}`}
                      className="fw-semibold text-decoration-none"
                    >
                      {product.name}
                    </Link>
                  </td>
                  <td>
                    <code className="small">{product.sku}</code>
                  </td>
                  <td>{product.category.name}</td>
                  <td>{formatIdr(product.priceIdr)}</td>
                  <td>
                    {product.stock}{' '}
                    {product.stock < 10 && (
                      <span className="badge bg-warning text-dark">Low</span>
                    )}
                  </td>
                  <td>
                    {product.available ? (
                      <span className="badge bg-success">Available</span>
                    ) : (
                      <span className="badge bg-secondary">
                        {product.isAvailable ? 'Out of stock' : 'Hidden'}
                      </span>
                    )}
                  </td>
                  <td className="text-end">
                    <Link
                      href={`/seller/products/${product.id}/edit`}
                      className="btn btn-sm btn-outline-primary me-2"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => void handleDelete(product.id, product.name)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ProtectedRoute>
  );
}
