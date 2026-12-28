import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pagination } from '@/components/Pagination';
import { ProductCard } from '@/components/ProductCard';
import { apiFetch, readApiError } from '@/lib/api';
import { Category, PaginatedResponse, Product } from '@/lib/types';

export default function BrowsePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMeta] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStock, setInStock] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch('/categories', {}, false);
        if (res.ok) {
          setCategories((await res.json()) as Category[]);
        }
      } catch {
        // ignore category load error
      }
    })();
  }, []);

  const loadProducts = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category) params.set('category', category);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (inStock) params.set('inStock', inStock);
      params.set('sort', sort);
      params.set('page', String(targetPage));
      params.set('limit', '12');

      const res = await apiFetch(`/products?${params.toString()}`, {}, false);
      if (!res.ok) {
        throw new Error(await readApiError(res, 'Failed to load products'));
      }
      const data = (await res.json()) as PaginatedResponse<Product>;
      setProducts(data.items);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [search, category, minPrice, maxPrice, inStock, sort]);

  useEffect(() => {
    void loadProducts(page);
  }, [loadProducts, page]);

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadProducts(1);
  };

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setInStock('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Browse Products</h1>
        <span className="text-muted small">{meta.total} products found</span>
      </div>

      <form
        className="card card-body shadow-sm mb-4"
        onSubmit={handleFilterSubmit}
      >
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <label htmlFor="search" className="form-label small mb-1">
              Search
            </label>
            <input
              id="search"
              type="text"
              className="form-control form-control-sm"
              placeholder="Name or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-md-2">
            <label htmlFor="category" className="form-label small mb-1">
              Category
            </label>
            <select
              id="category"
              className="form-select form-select-sm"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-1">
            <label htmlFor="minPrice" className="form-label small mb-1">
              Min Rp
            </label>
            <input
              id="minPrice"
              type="number"
              min={0}
              className="form-control form-control-sm"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
          </div>

          <div className="col-md-1">
            <label htmlFor="maxPrice" className="form-label small mb-1">
              Max Rp
            </label>
            <input
              id="maxPrice"
              type="number"
              min={0}
              className="form-control form-control-sm"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>

          <div className="col-md-2">
            <label htmlFor="inStock" className="form-label small mb-1">
              Availability
            </label>
            <select
              id="inStock"
              className="form-select form-select-sm"
              value={inStock}
              onChange={(e) => {
                setInStock(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="true">Available Only</option>
              <option value="false">Unavailable / Out</option>
            </select>
          </div>

          <div className="col-md-2">
            <label htmlFor="sort" className="form-label small mb-1">
              Sort By
            </label>
            <select
              id="sort"
              className="form-select form-select-sm"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>

          <div className="col-md-1 d-flex gap-1">
            <button type="submit" className="btn btn-sm btn-primary w-100">
              Go
            </button>
          </div>
        </div>
        <div className="mt-2">
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-decoration-none"
            onClick={handleReset}
          >
            Reset filters
          </button>
        </div>
      </form>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : products.length === 0 ? (
        <div className="alert alert-info">No products match your filters.</div>
      ) : (
        <>
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
