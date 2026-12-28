import Link from 'next/link';
import { formatIdr, getImageUrl } from '@/lib/format';
import { Product } from '@/lib/types';

export function ProductCard({ product }: { product: Product }) {
  const firstImage = product.images[0];

  return (
    <div className="col">
      <div className="card h-100 shadow-sm">
        {firstImage ? (
          <img
            src={getImageUrl(firstImage.filename)}
            alt={product.name}
            className="card-img-top product-card-img"
          />
        ) : (
          <div className="card-img-top product-card-img d-flex align-items-center justify-content-center text-muted">
            No Image
          </div>
        )}

        <div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
            <span className="badge bg-light text-dark border">
              {product.category.name}
            </span>
            {product.available ? (
              <span className="badge bg-success">In Stock ({product.stock})</span>
            ) : (
              <span className="badge bg-secondary">Unavailable</span>
            )}
          </div>

          <h5 className="card-title mt-1 mb-1">{product.name}</h5>
          <p className="card-text text-muted small mb-2">
            {product.description.length > 80
              ? `${product.description.slice(0, 80)}...`
              : product.description}
          </p>

          <div className="mt-auto">
            <div className="fw-bold fs-5 text-primary mb-2">
              {formatIdr(product.priceIdr)}
            </div>
            <Link
              href={`/products/${product.id}`}
              className="btn btn-outline-primary btn-sm w-100"
            >
              View Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
