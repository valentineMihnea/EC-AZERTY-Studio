'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Check, AlertCircle, Save } from 'lucide-react';
import type { ShippingAddressDTO } from '@/lib/shipping';

const EMPTY_ADDRESS: ShippingAddressDTO = {
  fullName: '',
  phone: '',
  street: '',
  city: '',
  postalCode: '',
  country: '',
};

interface SavedAddressCardProps {
  defaultName?: string | null;
}

export function SavedAddressCard({ defaultName }: SavedAddressCardProps) {
  const [address, setAddress] = useState<ShippingAddressDTO>({
    ...EMPTY_ADDRESS,
    fullName: defaultName || '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    fetch('/api/account/address', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (ignore) return;
        if (data?.shippingAddress) {
          setAddress(data.shippingAddress);
        } else if (defaultName) {
          setAddress((prev) => ({ ...prev, fullName: prev.fullName || defaultName }));
        }
      })
      .catch(() => {
        // Non-fatal: user can still enter a new address
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [defaultName]);

  const handleChange = (field: keyof ShippingAddressDTO, value: string) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
    setError(null);
    setSavedMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);
    setIsSaving(true);

    try {
      const res = await fetch('/api/account/address', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(address),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to save delivery address');
        return;
      }

      if (data.shippingAddress) {
        setAddress(data.shippingAddress);
      }
      setSavedMessage('Delivery address saved to your profile.');
    } catch {
      setError('Network error while saving address.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="rounded-lg bg-[#f59e0b]/10 p-2 text-[#f59e0b]">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Saved Delivery Address</h2>
            <p className="text-sm text-[#9ca3af]">
              Prefills your shipping details automatically during checkout.
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-11 animate-pulse rounded-lg bg-[#0f1117]" />
          <div className="h-11 animate-pulse rounded-lg bg-[#0f1117]" />
          <div className="h-11 animate-pulse rounded-lg bg-[#0f1117] sm:col-span-2" />
          <div className="h-11 animate-pulse rounded-lg bg-[#0f1117]" />
          <div className="h-11 animate-pulse rounded-lg bg-[#0f1117]" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center space-x-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {savedMessage && (
            <div className="flex items-center space-x-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
              <Check className="h-4 w-4 shrink-0" />
              <span>{savedMessage}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                Full Name
              </label>
              <input
                type="text"
                required
                value={address.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                placeholder="Alex Gamer"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={address.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+40 721 000 000"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                Street Address
              </label>
              <input
                type="text"
                required
                value={address.street}
                onChange={(e) => handleChange('street', e.target.value)}
                placeholder="Str. Exemplu nr. 42, Bl. A1, Ap. 12"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                City
              </label>
              <input
                type="text"
                required
                value={address.city}
                onChange={(e) => handleChange('city', e.target.value)}
                placeholder="Bucharest"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                Postal Code
              </label>
              <input
                type="text"
                required
                value={address.postalCode}
                onChange={(e) => handleChange('postalCode', e.target.value)}
                placeholder="010101"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                Country
              </label>
              <input
                type="text"
                required
                value={address.country}
                onChange={(e) => handleChange('country', e.target.value)}
                placeholder="Romania"
                className="w-full rounded-lg border border-[#374151] bg-[#0f1117] px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:border-[#f59e0b] focus:outline-none focus:ring-1 focus:ring-[#f59e0b]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center space-x-2 rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? 'Saving...' : 'Save Delivery Address'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
