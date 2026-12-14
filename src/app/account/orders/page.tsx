import React, { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { formatPrice } from '@/lib/catalog';
import { ORDER_STATUS_META, toOrderHistoryDTO } from '@/lib/orders';
import {
  ArrowLeft,
  ChevronRight,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
} from 'lucide-react';

async function OrderHistoryContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login?redirect=/account/orders');
  }

  const rawOrders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  const orders = rawOrders.map(toOrderHistoryDTO);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <nav className="flex items-center gap-1.5 text-xs text-[#9ca3af]" aria-label="Breadcrumb">
        <Link href="/" className="transition hover:text-white">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/account" className="transition hover:text-white">
          Account
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-white">Order History</span>
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Order History
          </h1>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Review your placed builds, item snapshots, and fulfillment progress.
          </p>
        </div>

        <Link
          href="/account"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#374151] bg-[#1a1d26] px-3.5 py-2 text-xs font-semibold text-[#f3f4f6] transition hover:border-[#f59e0b] hover:text-[#f59e0b]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Account</span>
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-8 text-center sm:p-12">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f59e0b]/20 bg-[#f59e0b]/10 text-[#f59e0b]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-white">No orders placed yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9ca3af]">
            Once you complete a checkout, your order reference, line items, and live shipping status will appear here.
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const placedDate = new Date(order.createdAt).toLocaleDateString('en-GB', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const addressParts = [
              order.shippingAddress?.street,
              order.shippingAddress?.city,
              order.shippingAddress?.postalCode,
              order.shippingAddress?.country,
            ].filter(Boolean);

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-[#262a36] bg-[#1a1d26]"
              >
                <div className="flex flex-col gap-3 border-b border-[#262a36] bg-[#141720] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-white">
                        Order #{order.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#9ca3af]">Placed on {placedDate}</p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs uppercase tracking-wider text-[#9ca3af]">Total</p>
                    <p className="text-lg font-black text-[#f59e0b]">
                      {formatPrice(order.totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div className="space-y-2.5">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                      <Package className="h-3.5 w-3.5 text-[#f59e0b]" />
                      <span>Items ({order.itemsCount})</span>
                    </h3>
                    <ul className="divide-y divide-[#262a36] rounded-xl border border-[#262a36] bg-[#0f1117]">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#f3f4f6]">{item.productName}</p>
                            <p className="text-xs text-[#9ca3af]">
                              {item.quantity} &times; {formatPrice(item.unitPrice)}
                            </p>
                          </div>
                          <span className="font-bold text-white">
                            {formatPrice(item.unitPrice * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {(order.shippingAddress?.deliveryLabel ||
                    addressParts.length > 0 ||
                    order.shippingAddress?.discountCode) && (
                    <div className="grid gap-3 border-t border-[#262a36] pt-4 text-xs text-[#d1d5db] sm:grid-cols-2">
                      {order.shippingAddress?.discountCode &&
                        typeof order.shippingAddress?.discountCents === 'number' && (
                          <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
                            <span className="font-semibold text-emerald-300">
                              Promo Code Applied: <span className="font-mono">{order.shippingAddress.discountCode}</span>
                            </span>
                            <span className="font-bold text-emerald-400">
                              -{formatPrice(order.shippingAddress.discountCents)}
                            </span>
                          </div>
                        )}
                      {order.shippingAddress?.deliveryLabel && (
                        <div className="flex items-start gap-2">
                          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                          <div>
                            <p className="font-semibold text-white">Delivery Method</p>
                            <p className="text-[#9ca3af]">
                              {order.shippingAddress.deliveryLabel}
                              {typeof order.shippingAddress.shippingCents === 'number' &&
                                ` (${
                                  order.shippingAddress.shippingCents === 0
                                    ? 'Free'
                                    : formatPrice(order.shippingAddress.shippingCents)
                                })`}
                            </p>
                          </div>
                        </div>
                      )}

                      {addressParts.length > 0 && (
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                          <div>
                            <p className="font-semibold text-white">Shipping Address</p>
                            <p className="text-[#9ca3af]">
                              {order.shippingAddress?.fullName
                                ? `${order.shippingAddress.fullName} — `
                                : ''}
                              {addressParts.join(', ')}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OrderHistoryPage() {
  return (
    <main className="min-h-[calc(100vh-100px)] bg-[#0f1117] text-[#f3f4f6]">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl space-y-4 px-4 py-10 sm:px-6 lg:px-8">
            <div className="h-10 w-48 animate-pulse rounded-lg bg-[#1a1d26]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#1a1d26]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[#1a1d26]" />
          </div>
        }
      >
        <OrderHistoryContent />
      </Suspense>
    </main>
  );
}
