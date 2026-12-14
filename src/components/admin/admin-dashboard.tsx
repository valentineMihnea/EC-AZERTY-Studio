'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { OrderStatus } from '@prisma/client';
import { CatalogCategoryDTO, CatalogProductDTO, formatPrice } from '@/lib/catalog';
import { OrderHistoryDTO } from '@/lib/order-types';
import { AdminProductsTab } from './admin-products-tab';
import { AdminCategoriesTab } from './admin-categories-tab';
import { AdminOrdersTab } from './admin-orders-tab';
import { AdminAnalyticsTab } from './admin-analytics-tab';
import { AdminDiscountsTab } from './admin-discounts-tab';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  FolderTree,
  PackageCheck,
  Shield,
  ShoppingBag,
  Tag,
} from 'lucide-react';

interface AdminDashboardProps {
  adminName: string;
}

type AdminTab = 'products' | 'categories' | 'orders' | 'discounts' | 'analytics';

export function AdminDashboard({ adminName }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [products, setProducts] = useState<CatalogProductDTO[]>([]);
  const [categories, setCategories] = useState<CatalogCategoryDTO[]>([]);
  const [orders, setOrders] = useState<OrderHistoryDTO[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const fetchAdminSnapshot = useCallback(async (statusFilter: string) => {
    const ordersUrl =
      statusFilter === 'ALL'
        ? '/api/admin/orders'
        : `/api/admin/orders?status=${encodeURIComponent(statusFilter)}`;

    const [productsRes, categoriesRes, ordersRes] = await Promise.all([
      fetch('/api/admin/products', { cache: 'no-store' }),
      fetch('/api/admin/categories', { cache: 'no-store' }),
      fetch(ordersUrl, { cache: 'no-store' }),
    ]);

    const [pData, cData, oData] = await Promise.all([
      productsRes.ok ? productsRes.json() : Promise.resolve({ products: [] }),
      categoriesRes.ok ? categoriesRes.json() : Promise.resolve({ categories: [] }),
      ordersRes.ok ? ordersRes.json() : Promise.resolve({ orders: [] }),
    ]);

    return {
      products: (pData.products ?? []) as CatalogProductDTO[],
      categories: (cData.categories ?? []) as CatalogCategoryDTO[],
      orders: (oData.orders ?? []) as OrderHistoryDTO[],
    };
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const snapshot = await fetchAdminSnapshot(orderStatusFilter);
      setProducts(snapshot.products);
      setCategories(snapshot.categories);
      setOrders(snapshot.orders);
    } catch {
      notify('Failed to load administration data.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [fetchAdminSnapshot, orderStatusFilter, notify]);

  useEffect(() => {
    let ignore = false;

    fetchAdminSnapshot(orderStatusFilter)
      .then((snapshot) => {
        if (ignore) return;
        setProducts(snapshot.products);
        setCategories(snapshot.categories);
        setOrders(snapshot.orders);
        setIsLoading(false);
      })
      .catch(() => {
        if (ignore) return;
        notify('Failed to load administration data.', 'error');
        setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [fetchAdminSnapshot, orderStatusFilter, notify]);

  const lowStockCount = products.filter(
    (p) => p.stock <= p.lowStockThreshold
  ).length;
  const activeOrdersCount = orders.filter(
    (o) => o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED
  ).length;
  const confirmedRevenueCents = orders
    .filter(
      (o) =>
        o.status === OrderStatus.PAID ||
        o.status === OrderStatus.PROCESSING ||
        o.status === OrderStatus.SHIPPED ||
        o.status === OrderStatus.DELIVERED
    )
    .reduce((acc, o) => acc + o.totalAmount, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3 py-1 text-xs font-bold text-[#f59e0b]">
            <Shield className="h-3.5 w-3.5" />
            <span>AZERTY Studio Backoffice</span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            Administration Panel
          </h1>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Signed in as <span className="font-semibold text-white">{adminName}</span>
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'products'
                ? 'bg-[#f59e0b] text-black'
                : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
            }`}
          >
            <Boxes className="h-4 w-4" />
            <span>Products ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'categories'
                ? 'bg-[#f59e0b] text-black'
                : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
            }`}
          >
            <FolderTree className="h-4 w-4" />
            <span>Categories ({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'orders'
                ? 'bg-[#f59e0b] text-black'
                : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Orders ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('discounts')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'discounts'
                ? 'bg-[#f59e0b] text-black'
                : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>Discounts</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === 'analytics'
                ? 'bg-[#f59e0b] text-black'
                : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Analytics</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
            Confirmed Revenue
          </p>
          <p className="mt-2 text-2xl font-black text-emerald-400">
            {formatPrice(confirmedRevenueCents)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Active Orders
            </p>
            <PackageCheck className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">{activeOrdersCount}</p>
        </div>

        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Catalog Products
            </p>
            <Boxes className="h-4 w-4 text-[#f59e0b]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">{products.length}</p>
        </div>

        <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Low Stock Alerts
            </p>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-amber-400">{lowStockCount}</p>
        </div>
      </div>

      {/* Tab Content */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-20 animate-pulse rounded-2xl bg-[#1a1d26]" />
          <div className="h-64 animate-pulse rounded-2xl bg-[#1a1d26]" />
        </div>
      ) : activeTab === 'products' ? (
        <AdminProductsTab
          products={products}
          categories={categories}
          onRefresh={loadAll}
          onNotify={notify}
        />
      ) : activeTab === 'categories' ? (
        <AdminCategoriesTab
          categories={categories}
          onRefresh={loadAll}
          onNotify={notify}
        />
      ) : activeTab === 'orders' ? (
        <AdminOrdersTab
          orders={orders}
          statusFilter={orderStatusFilter}
          onStatusFilterChange={setOrderStatusFilter}
          onRefresh={loadAll}
          onNotify={notify}
        />
      ) : activeTab === 'discounts' ? (
        <AdminDiscountsTab onNotify={notify} />
      ) : (
        <AdminAnalyticsTab />
      )}
    </div>
  );
}
