'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '@/lib/catalog';
import { Plus, Tag, Trash2, Power, RefreshCw } from 'lucide-react';

interface DiscountCodeDTO {
  id: string;
  code: string;
  discountPercent: number | null;
  discountCents: number | null;
  expiresAt: string | null;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

interface AdminDiscountsTabProps {
  onNotify: (message: string, type: 'success' | 'error') => void;
}

export function AdminDiscountsTab({ onNotify }: AdminDiscountsTabProps) {
  const [discounts, setDiscounts] = useState<DiscountCodeDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [valueInput, setValueInput] = useState('10');
  const [maxUsesInput, setMaxUsesInput] = useState('100');
  const [expiresAtInput, setExpiresAtInput] = useState('');

  const loadDiscounts = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/discounts', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setDiscounts(data.discounts ?? []);
      }
    } catch {
      onNotify('Failed to load discount codes.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    let ignore = false;
    fetch('/api/admin/discounts', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!ignore && data) {
          setDiscounts(data.discounts ?? []);
        }
      })
      .catch(() => {
        if (!ignore) onNotify('Failed to load discount codes.', 'error');
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [onNotify]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(valueInput);
    const maxUses = Number(maxUsesInput);

    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      onNotify('Enter a valid positive discount value.', 'error');
      return;
    }

    const value =
      discountType === 'fixed' ? Math.round(numericVal * 100) : Math.round(numericVal);

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          value,
          maxUses: Math.round(maxUses),
          expiresAt: expiresAtInput ? new Date(expiresAtInput).toISOString() : null,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        onNotify(data.error || 'Failed to create discount code', 'error');
        return;
      }

      setCode('');
      setExpiresAtInput('');
      onNotify(`Created promo code ${data.discount.code}`, 'success');
      await loadDiscounts();
    } catch {
      onNotify('Network error while creating discount code', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (item: DiscountCodeDTO) => {
    try {
      const res = await fetch(`/api/admin/discounts/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        onNotify(data.error || 'Failed to update discount status', 'error');
        return;
      }
      onNotify(
        `${item.code} ${!item.isActive ? 'activated' : 'deactivated'}`,
        'success'
      );
      await loadDiscounts();
    } catch {
      onNotify('Network error while updating discount code', 'error');
    }
  };

  const handleDelete = async (item: DiscountCodeDTO) => {
    if (!window.confirm(`Delete promo code "${item.code}"?`)) return;
    try {
      const res = await fetch(`/api/admin/discounts/${item.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        onNotify('Failed to delete discount code', 'error');
        return;
      }
      onNotify(`Deleted promo code ${item.code}`, 'success');
      await loadDiscounts();
    } catch {
      onNotify('Network error while deleting discount code', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Tag className="h-5 w-5 text-[#f59e0b]" />
            <span>Create Promotional Code</span>
          </h2>
          <button
            type="button"
            onClick={() => loadDiscounts()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-1.5 text-xs font-semibold text-[#f3f4f6] hover:border-[#f59e0b]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Code
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SPRING15"
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm font-mono uppercase text-white focus:border-[#f59e0b] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Type
            </label>
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as 'percent' | 'fixed')
              }
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed Amount (€)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              {discountType === 'percent' ? 'Percent (1-90)' : 'Amount (€)'}
            </label>
            <input
              type="number"
              required
              min="1"
              step={discountType === 'fixed' ? '0.01' : '1'}
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Max Uses
            </label>
            <input
              type="number"
              required
              min="1"
              value={maxUsesInput}
              onChange={(e) => setMaxUsesInput(e.target.value)}
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Expires At (Optional)
            </label>
            <input
              type="date"
              value={expiresAtInput}
              onChange={(e) => setExpiresAtInput(e.target.value)}
              className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-2 text-sm text-white focus:border-[#f59e0b] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-xl bg-[#f59e0b] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#d97706] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>{isSubmitting ? 'Creating...' : 'Create Discount Code'}</span>
        </button>
      </form>

      {/* Codes List */}
      <div className="overflow-hidden rounded-2xl border border-[#262a36] bg-[#1a1d26]">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#9ca3af]">
            Loading discount codes...
          </div>
        ) : discounts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#9ca3af]">
            No promotional codes created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#262a36] bg-[#13161f] text-xs uppercase tracking-wider text-[#9ca3af]">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Discount</th>
                  <th className="px-5 py-3">Usage</th>
                  <th className="px-5 py-3">Expires</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262a36]">
                {discounts.map((item) => {
                  const isExpired =
                    item.expiresAt !== null &&
                    new Date(item.expiresAt) <= new Date();

                  return (
                    <tr key={item.id} className="hover:bg-[#1f232e]/50">
                      <td className="px-5 py-3.5 font-mono font-bold text-white">
                        {item.code}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[#f59e0b]">
                        {item.discountPercent
                          ? `${item.discountPercent}% off`
                          : formatPrice(item.discountCents ?? 0)}
                      </td>
                      <td className="px-5 py-3.5 text-[#d1d5db]">
                        {item.usedCount} / {item.maxUses}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#9ca3af]">
                        {item.expiresAt
                          ? new Date(item.expiresAt).toLocaleDateString('en-GB')
                          : 'Never'}
                      </td>
                      <td className="px-5 py-3.5">
                        {isExpired ? (
                          <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-400">
                            Expired
                          </span>
                        ) : item.isActive ? (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#374151] bg-[#0f1117] px-2.5 py-0.5 text-xs font-semibold text-[#9ca3af]">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleToggle(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#374151] bg-[#0f1117] px-2.5 py-1 text-xs font-semibold text-[#d1d5db] hover:border-[#f59e0b] hover:text-white"
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{item.isActive ? 'Disable' : 'Enable'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
