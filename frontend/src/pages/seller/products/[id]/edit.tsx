import Link from 'next/link';
import { useRouter } from 'next/router';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiFetch, readApiError } from '@/lib/api';
import { getImageUrl } from '@/lib/format';
import { Category, Product } from '@/lib/types';

export default function EditProductPage() {
  const router = useRouter();
  const { id } = router.query;

  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceIdr, setPriceIdr] = useState('');
  const [stock, setStock] = useState('0');
  const [categoryId, setCategoryId] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [files, setFiles] = useState<File[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id || typeof id !== 'string') return;
    setLoading(true);
    setError('');
    try {
      const [prodRes, catRes] = await Promise.all([
        apiFetch(`/products/${id}`, {}, false),
        apiFetch('/categories', {}, false),
      ]);
      if (!prodRes.ok) {
        throw new Error(await readApiError(prodRes, 'Product not found'));
      }
      const p = (await prodRes.json()) as Product;
      setProduct(p);
      setName(p.name);
      setDescription(p.description);
      setPriceIdr(String(p.priceIdr));
      setStock(String(p.stock));
      setCategoryId(p.categoryId);
      setIsAvailable(p.isAvailable);

      if (catRes.ok) {
        setCategories((await catRes.json()) as Category[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load product');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRemoveImage = async (imageId: string) => {
    if (!product) return;
    setError('');
    const res = await apiFetch(`/products/${product.id}/images/${imageId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      setError(await readApiError(res, 'Failed to remove image'));
      return;
    }
    void loadData();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('description', description);
      formData.append('priceIdr', priceIdr);
      formData.append('stock', stock);
      formData.append('categoryId', categoryId);
      formData.append('isAvailable', String(isAvailable));
      for (const file of files) {
        formData.append('images', file);
      }

      const res = await apiFetch(`/products/${product.id}`, {
        method: 'PATCH',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await readApiError(res, 'Failed to update product'));
      }

      void router.push('/seller/products');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute roles={['SELLER']}>
      <div className="row justify-content-center">
        <div className="col-md-8">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h1 className="h3 mb-0">Edit Product</h1>
            <Link href="/seller/products" className="btn btn-outline-secondary btn-sm">
              Back
            </Link>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : (
            <div className="card shadow-sm">
              <div className="card-body p-4">
                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={(e) => void handleSubmit(e)}>
                  <div className="mb-3">
                    <label htmlFor="name" className="form-label">
                      Product Name
                    </label>
                    <input
                      id="name"
                      type="text"
                      className="form-control"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      minLength={2}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="description" className="form-label">
                      Description
                    </label>
                    <textarea
                      id="description"
                      className="form-control"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      minLength={5}
                      required
                    />
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label htmlFor="priceIdr" className="form-label">
                        Price (IDR)
                      </label>
                      <input
                        id="priceIdr"
                        type="number"
                        min={1}
                        step={1}
                        className="form-control"
                        value={priceIdr}
                        onChange={(e) => setPriceIdr(e.target.value)}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label htmlFor="stock" className="form-label">
                        Stock
                      </label>
                      <input
                        id="stock"
                        type="number"
                        min={0}
                        step={1}
                        className="form-control"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label htmlFor="categoryId" className="form-label">
                      Category
                    </label>
                    <select
                      id="categoryId"
                      className="form-select"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      required
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-check mb-3">
                    <input
                      id="isAvailable"
                      type="checkbox"
                      className="form-check-input"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                    />
                    <label htmlFor="isAvailable" className="form-check-label">
                      Enabled for sale
                    </label>
                  </div>

                  {product && product.images.length > 0 && (
                    <div className="mb-3">
                      <div className="form-label">
                        Existing Images ({product.images.length}/5)
                      </div>
                      <div className="d-flex gap-3 flex-wrap">
                        {product.images.map((img) => (
                          <div key={img.id} className="text-center">
                            <img
                              src={getImageUrl(img.filename)}
                              alt="Product"
                              className="thumb-img rounded border d-block mb-1"
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger py-0"
                              onClick={() => void handleRemoveImage(img.id)}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mb-4">
                    <label htmlFor="images" className="form-label">
                      Add More Images (total max 5)
                    </label>
                    <input
                      id="images"
                      type="file"
                      className="form-control"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
