import Link from 'next/link';
import { useRouter } from 'next/router';
import { FormEvent, useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiFetch, readApiError } from '@/lib/api';
import { Category } from '@/lib/types';

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceIdr, setPriceIdr] = useState('');
  const [stock, setStock] = useState('0');
  const [categoryId, setCategoryId] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [files, setFiles] = useState<File[]>([]);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCategories = async () => {
    const res = await apiFetch('/categories', {}, false);
    if (res.ok) {
      const data = (await res.json()) as Category[];
      setCategories(data);
      if (data.length > 0 && !categoryId) {
        setCategoryId(data[0].id);
      }
    }
  };

  useEffect(() => {
    void loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    setError('');
    const res = await apiFetch('/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCategoryName.trim() }),
    });
    if (!res.ok) {
      setError(await readApiError(res, 'Failed to create category'));
      return;
    }
    const created = (await res.json()) as Category;
    setCategories((prev) => [...prev, created]);
    setCategoryId(created.id);
    setNewCategoryName('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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

      const res = await apiFetch('/products', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await readApiError(res, 'Failed to create product'));
      }

      void router.push('/seller/products');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute roles={['SELLER']}>
      <div className="row justify-content-center">
        <div className="col-md-8">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h1 className="h3 mb-0">New Product</h1>
            <Link href="/seller/products" className="btn btn-outline-secondary btn-sm">
              Back
            </Link>
          </div>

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
                    className="form-select mb-2"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                  >
                    <option value="">Select category...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <div className="input-group input-group-sm">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Or create a new category..."
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => void handleAddCategory()}
                    >
                      Add Category
                    </button>
                  </div>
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
                    Enabled for sale (automatically shows unavailable when stock is 0)
                  </label>
                </div>

                <div className="mb-4">
                  <label htmlFor="images" className="form-label">
                    Product Images (max 5, JPEG/PNG/WebP/GIF, 5 MB each)
                  </label>
                  <input
                    id="images"
                    type="file"
                    className="form-control"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={(e) =>
                      setFiles(Array.from(e.target.files ?? []).slice(0, 5))
                    }
                  />
                  {files.length > 0 && (
                    <div className="form-text">
                      Selected: {files.map((f) => f.name).join(', ')}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-success"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Create Product'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
