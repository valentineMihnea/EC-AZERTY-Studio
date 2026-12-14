'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCart } from '@/components/cart/cart-provider';
import { formatPrice } from '@/lib/catalog';
import { ORDER_STATUS_META, type OrderHistoryDTO } from '@/lib/order-types';
import {
  CheckCircle2,
  Clock,
  Package,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('orderNumber');
  const { refreshCart } = useCart();

  const [order, setOrder] = useState<OrderHistoryDTO | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(orderNumber));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) {
      return;
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const maxAttempts = 6;

    const loadOrder = async () => {
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderNumber)}`,
          { cache: 'no-store' }
        );

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (!cancelled) {
            setError(data.error || 'Could not load order status');
            setIsLoading(false);
          }
          return;
        }

        const data = await res.json();
        const loadedOrder: OrderHistoryDTO = data.order;

        if (!cancelled) {
          setOrder(loadedOrder);
          setIsLoading(false);

          if (loadedOrder.status !== 'PENDING') {
            void refreshCart();
            return;
          }

          attempts += 1;
          if (attempts < maxAttempts) {
            timeoutId = setTimeout(loadOrder, 1500);
          }
        }
      } catch {
        if (!cancelled) {
          setError('Network error while checking payment status');
          setIsLoading(false);
        }
      }
    };

    void loadOrder();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [orderNumber, refreshCart]);

  if (!orderNumber) {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-[#262a36] bg-[#1a1d26] p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[#f59e0b]" />
        <h1 className="text-xl font-black text-white">Missing Order Number</h1>
        <p className="mt-2 text-sm text-[#9ca3af]">
          Check your order history to verify any recently placed orders.
        </p>
        <Link
          href="/account/orders"
          className="mt-6 inline-flex items-center space-x-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#d97706]"
        >
          <span>View Order History</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-[#262a36] bg-[#1a1d26] p-8 text-center">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#f59e0b] border-t-transparent" />
        <h1 className="text-lg font-bold text-white">
          Verifying Payment with Server...
        </h1>
        <p className="mt-1 text-sm text-[#9ca3af]">
          Order <span className="font-mono text-white">{orderNumber}</span>
        </p>
      </div>
    );
  }

  const isPaid = order && order.status !== 'PENDING' && order.status !== 'CANCELLED';
  const statusMeta = order ? ORDER_STATUS_META[order.status] : null;

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 sm:p-8 space-y-6">
      <div className="text-center">
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
            isPaid
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-amber-500/15 text-[#f59e0b]'
          }`}
        >
          {isPaid ? (
            <CheckCircle2 className="h-8 w-8" />
          ) : (
            <Clock className="h-8 w-8" />
          )}
        </div>

        <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#f59e0b]">
          Order {orderNumber}
        </p>

        <h1 className="mt-2 text-2xl font-black text-white">
          {isPaid
            ? 'Payment Confirmed!'
            : 'Order Created — Awaiting Webhook Confirmation'}
        </h1>

        <p className="mt-2 text-sm text-[#9ca3af]">
          {isPaid
            ? 'Your Stripe payment webhook has been verified and stock has been reserved.'
            : 'We only mark an order as Paid once the signed Stripe webhook arrives. Refresh or check Order History in a moment.'}
        </p>

        {statusMeta && (
          <div className="mt-4">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
            >
              Status: {statusMeta.label}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {order && (
        <div className="rounded-xl border border-[#262a36] bg-[#0f1117] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#9ca3af]">
            <span className="flex items-center space-x-1.5 font-bold">
              <Package className="h-4 w-4 text-[#f59e0b]" />
              <span>Order Items</span>
            </span>
            <span className="font-bold text-white">
              Total: {formatPrice(order.totalAmount)}
            </span>
          </div>

          <ul className="divide-y divide-[#262a36] text-sm">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-2.5"
              >
                <span className="text-[#f3f4f6]">
                  {item.quantity}× {item.productName}
                </span>
                <span className="font-semibold text-[#f59e0b]">
                  {formatPrice(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/account/orders"
          className="inline-flex items-center justify-center space-x-2 rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
        >
          <span>View Order History</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/products"
          className="inline-flex items-center justify-center rounded-xl border border-[#374151] px-5 py-2.5 text-sm font-semibold text-[#f3f4f6] transition hover:bg-[#262a36]"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <main className="flex min-h-[calc(100vh-100px)] items-center justify-center bg-[#0f1117] px-4 py-12 text-[#f3f4f6]">
      <Suspense fallback={<div className="text-[#9ca3af]">Loading order confirmation...</div>}>
        <CheckoutSuccessContent />
      </Suspense>
    </main>
  );
}
