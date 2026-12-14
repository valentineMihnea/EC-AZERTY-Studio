'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCart } from '@/components/cart/cart-provider';
import { FREE_SHIPPING_THRESHOLD_CENTS, formatPrice } from '@/lib/catalog';
import {
  X,
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  Truck,
  Keyboard,
  AlertCircle,
} from 'lucide-react';

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotalCents,
    freeShippingEligible,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCart();

  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDrawerOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActionError(null);
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  const handleClose = () => {
    setActionError(null);
    closeDrawer();
  };

  if (!isDrawerOpen) {
    return null;
  }

  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_CENTS + 1 - subtotalCents
  );
  const progressPercent = Math.min(
    100,
    Math.round((subtotalCents / (FREE_SHIPPING_THRESHOLD_CENTS + 1)) * 100)
  );

  const handleUpdateQty = async (itemId: string, nextQty: number) => {
    setActionError(null);
    setBusyItemId(itemId);
    const result = await updateQuantity(itemId, nextQty);
    if (!result.success && result.error) {
      setActionError(result.error);
    }
    setBusyItemId(null);
  };

  const handleRemove = async (itemId: string) => {
    setActionError(null);
    setBusyItemId(itemId);
    await removeItem(itemId);
    setBusyItemId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={handleClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-[#262a36] bg-[#0f1117] text-[#f3f4f6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#262a36] bg-[#1a1d26] px-5 py-4">
          <div className="flex items-center space-x-2.5">
            <ShoppingBag className="h-5 w-5 text-[#f59e0b]" />
            <h2 className="text-base font-black tracking-tight text-white">
              Shopping Cart ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping cart"
            className="rounded-lg p-1.5 text-[#9ca3af] transition hover:bg-[#262a36] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Shipping Banner */}
        <div className="border-b border-[#262a36] bg-[#1a1d26]/50 px-5 py-3">
          <div className="flex items-center space-x-2 text-xs">
            <Truck className="h-4 w-4 shrink-0 text-[#f59e0b]" />
            {freeShippingEligible ? (
              <span className="font-semibold text-emerald-400">
                Free EU tracked shipping unlocked!
              </span>
            ) : (
              <span className="text-[#d1d5db]">
                Add{' '}
                <strong className="text-[#f59e0b]">
                  {formatPrice(remainingForFreeShipping)}
                </strong>{' '}
                more for free standard shipping (&gt; €100)
              </span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#262a36]">
            <div
              className={`h-full transition-all duration-300 ${
                freeShippingEligible ? 'bg-emerald-500' : 'bg-[#f59e0b]'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Error Banner */}
        {actionError && (
          <div className="mx-5 mt-4 flex items-center space-x-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#262a36] bg-[#1a1d26] text-[#f59e0b]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="text-base font-bold text-white">Your cart is empty</p>
              <p className="mt-1 max-w-xs text-xs text-[#9ca3af]">
                Explore custom mechanical keyboards, switches, and keycaps to start your build.
              </p>
              <Link
                href="/products"
                onClick={closeDrawer}
                className="mt-5 inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-xs font-bold text-black transition hover:bg-[#d97706]"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const isBusy = busyItemId === item.id;
                const lineTotal = item.price * item.quantity;
                const atStockLimit = item.quantity >= item.stock;

                return (
                  <li
                    key={item.id}
                    className="flex gap-3.5 rounded-xl border border-[#262a36] bg-[#1a1d26] p-3.5"
                  >
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={closeDrawer}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#0f1117]"
                    >
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#374151]">
                          <Keyboard className="h-6 w-6" />
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeDrawer}
                          className="line-clamp-1 text-sm font-bold text-white hover:text-[#f59e0b] transition"
                        >
                          {item.name}
                        </Link>
                        <span className="shrink-0 text-sm font-bold text-[#f59e0b]">
                          {formatPrice(lineTotal)}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-lg border border-[#374151] bg-[#0f1117]">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleUpdateQty(item.id, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="p-1.5 text-[#9ca3af] transition hover:text-white disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy || atStockLimit}
                            onClick={() =>
                              handleUpdateQty(item.id, item.quantity + 1)
                            }
                            aria-label={`Increase quantity for ${item.name}`}
                            className="p-1.5 text-[#9ca3af] transition hover:text-white disabled:opacity-30"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="inline-flex items-center space-x-1 rounded-md px-2 py-1 text-xs text-[#9ca3af] transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#262a36] bg-[#1a1d26] p-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#9ca3af]">
                <span>Standard Shipping</span>
                <span
                  className={
                    freeShippingEligible
                      ? 'font-semibold text-emerald-400'
                      : 'text-white'
                  }
                >
                  {freeShippingEligible ? 'FREE' : formatPrice(499)}
                </span>
              </div>
              <div className="flex items-center justify-between text-base font-black text-white">
                <span>Subtotal</span>
                <span className="text-[#f59e0b]">
                  {formatPrice(subtotalCents)}
                </span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={closeDrawer}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-[#f59e0b] py-3 text-sm font-bold text-black transition hover:bg-[#d97706]"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
