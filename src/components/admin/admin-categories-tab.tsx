'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CatalogCategoryDTO } from '@/lib/catalog';
import { Edit2, Loader2, Plus, Trash2, Upload, X, FolderTree } from 'lucide-react';

interface AdminCategoriesTabProps {
  categories: CatalogCategoryDTO[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

interface CategoryFormState {
  id?: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
}

function slugifyClient(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminCategoriesTab({
  categories,
  onRefresh,
  onNotify,
}: AdminCategoriesTabProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<CategoryFormState>({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
  });

  const openCreateModal = () => {
    setSlugTouched(false);
    setForm({ name: '', slug: '', description: '', imageUrl: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (category: CatalogCategoryDTO) => {
    setSlugTouched(true);
    setForm({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      imageUrl: category.imageUrl || '',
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

      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      onNotify('Category image uploaded', 'success');
    } catch {
      onNotify('Network error during image upload', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || slugifyClient(form.name),
        description: form.description.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
      };

      const url = form.id
        ? `/api/admin/categories/${form.id}`
        : '/api/admin/categories';
      const method = form.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        onNotify(data.error || 'Failed to save category', 'error');
        return;
      }

      setIsModalOpen(false);
      await onRefresh();
      onNotify(
        form.id ? 'Category updated.' : 'Category created.',
        'success'
      );
    } catch {
      onNotify('Network error while saving category', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (category: CatalogCategoryDTO) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;

    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to delete category', 'error');
        return;
      }
      await onRefresh();
      onNotify(`Deleted category "${category.name}"`, 'success');
    } catch {
      onNotify('Network error while deleting category', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-[#262a36] bg-[#1a1d26] p-4">
        <div>
          <h2 className="text-base font-bold text-white">Store Categories</h2>
          <p className="text-xs text-[#9ca3af]">
            Manage product categories. Categories with assigned products cannot be deleted.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#f59e0b] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#d97706]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((category) => (
          <div
            key={category.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5"
          >
            <div className="flex items-start gap-4">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#262a36] bg-[#0f1117]">
                {category.imageUrl ? (
                  <Image
                    src={category.imageUrl}
                    alt={category.name}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#4b5563]">
                    <FolderTree className="h-6 w-6" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{category.name}</h3>
                  <span className="rounded-full border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-2.5 py-0.5 text-xs font-semibold text-[#f59e0b]">
                    {category.productCount} products
                  </span>
                </div>
                <p className="font-mono text-xs text-[#6b7280]">/{category.slug}</p>
                {category.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-[#9ca3af]">
                    {category.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#262a36] pt-3">
              <button
                type="button"
                onClick={() => openEditModal(category)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-1.5 text-xs font-semibold text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-[#f59e0b]"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(category)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-[#262a36] pb-3">
              <h2 className="text-lg font-black text-white">
                {form.id ? 'Edit Category' : 'Create Category'}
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
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Name *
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

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Category Image
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2.5 py-1 text-xs font-bold text-[#f59e0b] hover:bg-[#f59e0b]/20">
                    {isUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="/api/uploads/... or https://..."
                  className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none"
                />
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
                  <span>{form.id ? 'Save Category' : 'Create Category'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
