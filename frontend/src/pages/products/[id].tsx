import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { apiFetch, readApiError } from '@/lib/api';
import { formatIdr, getImageUrl } from '@/lib/format';
import { Product } from '@/lib/types';

export default function ProductDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id || typeof id !== 'string') return;
    void (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch(`/products/${id}`, {}, false);
        if (!res.ok) {
          throw new Error(await readApiError(res, 'Product not found'));
        }
        setProduct((await res.json()) as Product);
        setActiveImage(0);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load product');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div>
        <div className="alert alert-danger">{error || 'Product not found'}</div>
        <Link href="/" className="btn btn-outline-secondary">
          Back to Browse
        </Link>
      </div>
    );
  }

  const currentImg = product.images[activeImage];

  return (
    <div>
      <Link href="/" className="btn btn-link ps-0 mb-3">
        ← Back to Browse
      </Link>

      <div className="card shadow-sm">
        <div className="card-body">
          <div className="row g-4">
            <div className="col-md-6">
              {currentImg ? (
                <img
                  src={getImageUrl(currentImg.filename)}
                  alt={product.name}
                  className="product-detail-img rounded border mb-2"
                />
              ) : (
                <div className="product-detail-img rounded border d-flex align-items-center justify-content-center text-muted">
                  No Image
                </div>
              )}

              {product.images.length > 1 && (
                <div className="d-flex gap-2 flex-wrap">
                  {product.images.map((img, idx) => (
                    <img
                      key={img.id}
                      src={getImageUrl(img.filename)}
                      alt={`${product.name} ${idx + 1}`}
                      className={`thumb-img rounded border ${
                        idx === activeImage ? 'border-primary border-2' : ''
                      }`}
                      onClick={() => setActiveImage(idx)}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="col-md-6">
              <div className="d-flex gap-2 mb-2">
                <span className="badge bg-light text-dark border">
                  {product.category.name}
                </span>
                {product.available ? (
                  <span className="badge bg-success">
                    Available ({product.stock} in stock)
                  </span>
                ) : (
                  <span className="badge bg-secondary">
                    Unavailable (stock: {product.stock})
                  </span>
                )}
              </div>

              <h1 className="h3">{product.name}</h1>
              <p className="text-muted small mb-2">
                SKU: <code>{product.sku}</code> · Sold by {product.seller.name}
              </p>

              <div className="fs-2 fw-bold text-primary my-3">
                {formatIdr(product.priceIdr)}
              </div>

              <p style={{ whiteSpace: 'pre-line' }}>{product.description}</p>

              <div className="alert alert-light border small mt-4 mb-0">
                Add to Cart and Checkout arrive in Phase 4.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
