'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CatalogCategoryDTO, CatalogProductDTO, formatPrice } from '@/lib/catalog';
import { StockBadge } from '@/components/catalog/stock-badge';
import {
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';

interface AdminProductsTabProps {
  products: CatalogProductDTO[];
  categories: CatalogCategoryDTO[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

interface SpecRow {
  key: string;
  value: string;
}

interface ProductFormState {
  id?: string;
  name: string;
  slug: string;
  description: string;
  priceEuros: string;
  stock: string;
  lowStockThreshold: string;
  isFeatured: boolean;
  categoryId: string;
  images: string[];
  specRows: SpecRow[];
}

function toSpecRows(specs: Record<string, string | number | boolean>): SpecRow[] {
  const entries = Object.entries(specs);
  if (entries.length === 0) return [{ key: '', value: '' }];
  return entries.map(([key, value]) => ({ key, value: String(value) }));
}

function toSpecsObject(rows: SpecRow[]): Record<string, string | number | boolean> {
  const specs: Record<string, string | number | boolean> = {};
  for (const row of rows) {
    const key = row.key.trim();
    const val = row.value.trim();
    if (!key || !val) continue;
    if (val === 'true') specs[key] = true;
    else if (val === 'false') specs[key] = false;
    else specs[key] = val;
  }
  return specs;
}

function slugifyClient(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminProductsTab({
  products,
  categories,
  onRefresh,
  onNotify,
}: AdminProductsTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<ProductFormState>({
    name: '',
    slug: '',
    description: '',
    priceEuros: '0.00',
    stock: '10',
    lowStockThreshold: '5',
    isFeatured: false,
    categoryId: categories[0]?.id ?? '',
    images: [],
    specRows: [{ key: '', value: '' }],
  });

  const filteredProducts = products.filter((product) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      product.name.toLowerCase().includes(q) ||
      product.slug.toLowerCase().includes(q);
    const matchesCategory =
      categoryFilter === 'all' || product.category.id === categoryFilter;
    const matchesLowStock =
      !lowStockOnly || product.stock <= product.lowStockThreshold;
    return matchesSearch && matchesCategory && matchesLowStock;
  });

  const openCreateModal = () => {
    setSlugTouched(false);
    setImageUrlInput('');
    setForm({
      name: '',
      slug: '',
      description: '',
      priceEuros: '99.99',
      stock: '10',
      lowStockThreshold: '5',
      isFeatured: false,
      categoryId: categories[0]?.id ?? '',
      images: [],
      specRows: [{ key: 'layout', value: '' }],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (product: CatalogProductDTO) => {
    setSlugTouched(true);
    setImageUrlInput('');
    setForm({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      priceEuros: (product.price / 100).toFixed(2),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      isFeatured: product.isFeatured,
      categoryId: product.category.id,
      images: [...product.images],
      specRows: toSpecRows(product.specs),
    });
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Image upload failed', 'error');
        return;
      }

      setForm((prev) => ({
        ...prev,
        images: [...prev.images, data.url],
      }));
      onNotify('Image uploaded', 'success');
    } catch {
      onNotify('Network error during image upload', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
    }));
    setImageUrlInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceFloat = Number.parseFloat(form.priceEuros);
    const stockInt = Number.parseInt(form.stock, 10);
    const thresholdInt = Number.parseInt(form.lowStockThreshold, 10);

    if (!Number.isFinite(priceFloat) || priceFloat < 0) {
      onNotify('Please enter a valid non-negative price in euros.', 'error');
      return;
    }
    if (!Number.isInteger(stockInt) || stockInt < 0) {
      onNotify('Please enter a valid non-negative integer stock.', 'error');
      return;
    }
    if (!Number.isInteger(thresholdInt) || thresholdInt < 0) {
      onNotify('Please enter a valid low-stock threshold.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || slugifyClient(form.name),
        description: form.description.trim(),
        price: Math.round(priceFloat * 100),
        stock: stockInt,
        lowStockThreshold: thresholdInt,
        isFeatured: form.isFeatured,
        categoryId: form.categoryId,
        images: form.images,
        specs: toSpecsObject(form.specRows),
      };

      const url = form.id
        ? `/api/admin/products/${form.id}`
        : '/api/admin/products';
      const method = form.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        onNotify(data.error || 'Failed to save product', 'error');
        return;
      }

      setIsModalOpen(false);
      await onRefresh();
      onNotify(
        form.id ? 'Product updated successfully.' : 'Product created successfully.',
        'success'
      );
    } catch {
      onNotify('Network error while saving product', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickStockAdjust = async (product: CatalogProductDTO, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: nextStock }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to adjust stock', 'error');
        return;
      }
      await onRefresh();
      onNotify(`Updated stock for ${product.name} to ${nextStock}`, 'success');
    } catch {
      onNotify('Network error while adjusting stock', 'error');
    }
  };

  const handleDelete = async (product: CatalogProductDTO) => {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to delete product', 'error');
        return;
      }
      await onRefresh();
      onNotify(`Deleted "${product.name}"`, 'success');
    } catch {
      onNotify('Network error while deleting product', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#262a36] bg-[#1a1d26] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6b7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#d1d5db]">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="h-4 w-4 rounded border-[#374151] bg-[#0f1117] accent-[#f59e0b]"
            />
            <span>Low Stock Only</span>
          </label>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={categories.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f59e0b] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#d97706] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-2xl border border-[#262a36] bg-[#1a1d26]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#262a36] bg-[#141720] text-xs uppercase tracking-wider text-[#9ca3af]">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262a36]">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#9ca3af]">
                    No products match the current filters.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-[#141720]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg border border-[#262a36] bg-[#0f1117]">
                          {product.images[0] ? (
                            <Image
                              src={product.images[0]}
                              alt={product.name}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#4b5563]">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{product.name}</p>
                          <p className="truncate font-mono text-xs text-[#6b7280]">
                            {product.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#d1d5db]">{product.category.name}</td>
                    <td className="px-4 py-3 font-semibold text-white">
                      {formatPrice(product.price)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickStockAdjust(product, -1)}
                          className="rounded border border-[#374151] bg-[#0f1117] px-2 py-0.5 text-xs text-[#d1d5db] hover:border-[#f59e0b] hover:text-white"
                          aria-label={`Decrease stock for ${product.name}`}
                        >
                          -
                        </button>
                        <span className="w-8 text-center font-mono font-bold text-white">
                          {product.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStockAdjust(product, 1)}
                          className="rounded border border-[#374151] bg-[#0f1117] px-2 py-0.5 text-xs text-[#d1d5db] hover:border-[#f59e0b] hover:text-white"
                          aria-label={`Increase stock for ${product.name}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StockBadge
                        stock={product.stock}
                        lowStockThreshold={product.lowStockThreshold}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#374151] bg-[#0f1117] px-2.5 py-1.5 text-xs font-semibold text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-[#262a36] pb-3">
              <h2 className="text-lg font-black text-white">
                {form.id ? 'Edit Product' : 'Create New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-[#9ca3af] hover:bg-[#262a36] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: val,
                        slug: slugTouched ? prev.slug : slugifyClient(val),
                      }));
                    }}
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((prev) => ({ ...prev, slug: e.target.value }));
                    }}
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 font-mono text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Category *
                  </label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, categoryId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Price (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.priceEuros}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, priceEuros: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, stock: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Low Stock Alert Threshold
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        lowStockThreshold: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#f3f4f6]">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-[#374151] bg-[#0f1117] accent-[#f59e0b]"
                    />
                    <span>Feature on Storefront Home</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                />
              </div>

              {/* Images & File Upload */}
              <div className="space-y-2.5 rounded-xl border border-[#262a36] bg-[#0f1117] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Product Images (Upload or URL)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-3 py-1.5 text-xs font-bold text-[#f59e0b] transition hover:bg-[#f59e0b]/20">
                    {isUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{isUploading ? 'Uploading...' : 'Upload Image File'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste an image URL (https://...)"
                    className="flex-1 rounded-lg border border-[#374151] bg-[#1a1d26] px-3 py-1.5 text-xs text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="rounded-lg border border-[#374151] bg-[#1a1d26] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#f59e0b]"
                  >
                    Add URL
                  </button>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-4">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[#262a36] bg-[#1a1d26]"
                      >
                        <Image
                          src={url}
                          alt={`Product preview ${idx + 1}`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove image"
                          className="absolute right-1 top-1 rounded bg-black/80 p-1 text-rose-400 hover:text-rose-300"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Technical Specs */}
              <div className="space-y-2 rounded-xl border border-[#262a36] bg-[#0f1117] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Technical Specifications
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        specRows: [...prev.specRows, { key: '', value: '' }],
                      }))
                    }
                    className="text-xs font-semibold text-[#f59e0b] hover:underline"
                  >
                    + Add Spec Row
                  </button>
                </div>

                <div className="space-y-2">
                  {form.specRows.map((row, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Key (e.g. layout)"
                        value={row.key}
                        onChange={(e) => {
                          const updated = [...form.specRows];
                          updated[idx] = { ...updated[idx], key: e.target.value };
                          setForm((prev) => ({ ...prev, specRows: updated }));
                        }}
                        className="w-1/3 rounded-lg border border-[#374151] bg-[#1a1d26] px-2.5 py-1.5 text-xs text-white focus:border-[#f59e0b] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Value (e.g. 75%)"
                        value={row.value}
                        onChange={(e) => {
                          const updated = [...form.specRows];
                          updated[idx] = { ...updated[idx], value: e.target.value };
                          setForm((prev) => ({ ...prev, specRows: updated }));
                        }}
                        className="flex-1 rounded-lg border border-[#374151] bg-[#1a1d26] px-2.5 py-1.5 text-xs text-white focus:border-[#f59e0b] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            specRows: prev.specRows.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded-lg px-2 text-rose-400 hover:bg-rose-500/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#262a36] pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-[#374151] px-4 py-2 text-sm font-semibold text-[#d1d5db] hover:bg-[#262a36]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#f59e0b] px-5 py-2 text-sm font-bold text-black transition hover:bg-[#d97706] disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{form.id ? 'Save Changes' : 'Create Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
