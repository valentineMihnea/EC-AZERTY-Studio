'use client';

import React, { useState } from 'react';
import { OrderStatus } from '@prisma/client';
import { formatPrice } from '@/lib/catalog';
import {
  ALLOWED_ORDER_TRANSITIONS,
  ORDER_STATUS_META,
  OrderHistoryDTO,
} from '@/lib/order-types';
import { Loader2, Mail, Package, RefreshCw } from 'lucide-react';

interface AdminOrdersTabProps {
  orders: OrderHistoryDTO[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

const FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: 'ALL', label: 'All Orders' },
  { value: OrderStatus.PENDING, label: 'New (Pending)' },
  { value: OrderStatus.PAID, label: 'Paid' },
  { value: OrderStatus.SHIPPED, label: 'Shipped' },
  { value: OrderStatus.DELIVERED, label: 'Delivered' },
  { value: OrderStatus.CANCELLED, label: 'Cancelled' },
];

export function AdminOrdersTab({
  orders,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  onNotify,
}: AdminOrdersTabProps) {
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (
      nextStatus === OrderStatus.CANCELLED &&
      !window.confirm(
        'Cancel this order? If payment was already confirmed, product stock will be automatically restored.'
      )
    ) {
      return;
    }

    setUpdatingOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok) {
        onNotify(data.error || 'Failed to update order status', 'error');
        return;
      }

      await onRefresh();
      onNotify(
        `Order #${data.order.orderNumber} updated to ${ORDER_STATUS_META[nextStatus].label}`,
        'success'
      );
    } catch {
      onNotify('Network error while updating order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#262a36] bg-[#1a1d26] p-4">
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onStatusFilterChange(opt.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#f59e0b] text-black'
                    : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onRefresh()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#374151] bg-[#0f1117] px-3 py-1.5 text-xs font-semibold text-[#f3f4f6] hover:border-[#f59e0b]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-10 text-center text-sm text-[#9ca3af]">
          No orders found for this status filter.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const nextStatuses = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
            const isUpdating = updatingOrderId === order.id;

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5 space-y-4"
              >
                <div className="flex flex-col gap-3 border-b border-[#262a36] pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-white">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-[#9ca3af]">
                      <Mail className="h-3.5 w-3.5" />
                      <span>{order.customerEmail}</span>
                      {order.customerName ? `(${order.customerName})` : ''}
                      <span>&middot;</span>
                      <span>
                        {new Date(order.createdAt).toLocaleDateString('en-GB', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs uppercase tracking-wider text-[#9ca3af]">Total</p>
                    <p className="text-lg font-black text-[#f59e0b]">
                      {formatPrice(order.totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                    <Package className="h-3.5 w-3.5 text-[#f59e0b]" />
                    <span>Items ({order.itemsCount})</span>
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg border border-[#262a36] bg-[#0f1117] px-3 py-2 text-xs"
                      >
                        <span className="truncate text-[#f3f4f6]">
                          {item.quantity}&times; {item.productName}
                        </span>
                        <span className="ml-2 shrink-0 font-semibold text-white">
                          {formatPrice(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Transitions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262a36] pt-3">
                  <span className="text-xs text-[#9ca3af]">
                    {nextStatuses.length > 0
                      ? 'Transition order status:'
                      : 'Order is in terminal state.'}
                  </span>

                  <div className="flex flex-wrap gap-2">
                    {nextStatuses.map((targetStatus) => {
                      const isCancel = targetStatus === OrderStatus.CANCELLED;
                      return (
                        <button
                          key={targetStatus}
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleStatusChange(order.id, targetStatus)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                            isCancel
                              ? 'border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                              : 'border border-[#f59e0b]/40 bg-[#f59e0b]/15 text-[#f59e0b] hover:bg-[#f59e0b] hover:text-black'
                          }`}
                        >
                          {isUpdating && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>
                            Mark as {ORDER_STATUS_META[targetStatus].label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
