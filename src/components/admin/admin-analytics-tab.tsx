'use client';

import React, { useEffect, useState } from 'react';
import { formatPrice } from '@/lib/catalog';
import type { AdminSalesStatsDTO, StatsInterval } from '@/lib/admin-stats';
import { BarChart3, Award, TrendingUp, ShoppingBag, PackageCheck } from 'lucide-react';

const INTERVAL_OPTIONS: Array<{ value: StatsInterval; label: string }> = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'all', label: 'All Time' },
];

export function AdminAnalyticsTab() {
  const [interval, setInterval] = useState<StatsInterval>('30d');
  const [stats, setStats] = useState<AdminSalesStatsDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    fetch(`/api/admin/stats?interval=${encodeURIComponent(interval)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to load sales analytics');
        }
        return res.json() as Promise<AdminSalesStatsDTO>;
      })
      .then((data) => {
        if (!ignore) {
          setStats(data);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(
            err instanceof Error ? err.message : 'Failed to load sales analytics'
          );
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [interval]);

  const handleIntervalChange = (next: StatsInterval) => {
    if (next === interval) return;
    setIsLoading(true);
    setInterval(next);
  };

  const maxDailyRevenue = stats
    ? Math.max(1, ...stats.dailySales.map((d) => d.revenueCents))
    : 1;
  const maxUnitsSold = stats && stats.topProducts.length > 0
    ? Math.max(1, ...stats.topProducts.map((p) => p.unitsSold))
    : 1;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#262a36] bg-[#1a1d26] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-white">Sales Analytics Dashboard</h2>
          <p className="text-xs text-[#9ca3af]">
            Revenue, Average Order Value (AOV), daily breakdown, and top-selling gear.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {INTERVAL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleIntervalChange(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                interval === opt.value
                  ? 'bg-[#f59e0b] text-black'
                  : 'border border-[#374151] bg-[#0f1117] text-[#d1d5db] hover:border-[#f59e0b]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {isLoading || !stats ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#1a1d26]" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl bg-[#1a1d26]" />
        </div>
      ) : (
        <>
          {/* Interval KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Interval Revenue
                </p>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-black text-emerald-400">
                {formatPrice(stats.totalRevenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Average Order Value
                </p>
                <BarChart3 className="h-4 w-4 text-[#f59e0b]" />
              </div>
              <p className="mt-2 text-2xl font-black text-[#f59e0b]">
                {formatPrice(stats.avgOrderValue)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Paid Orders
                </p>
                <ShoppingBag className="h-4 w-4 text-blue-400" />
              </div>
              <p className="mt-2 text-2xl font-black text-white">{stats.ordersCount}</p>
            </div>

            <div className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Active Orders
                </p>
                <PackageCheck className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-2xl font-black text-white">{stats.activeOrders}</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Daily Sales Bar Chart */}
            <section className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6 lg:col-span-2">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">Daily Sales Revenue</h3>
                  <p className="text-xs text-[#9ca3af]">
                    Hover any bar for exact daily total and order count
                  </p>
                </div>
                <span className="rounded-full border border-[#262a36] bg-[#0f1117] px-3 py-1 text-xs font-semibold text-[#9ca3af]">
                  {stats.dailySales.length} day bucket(s)
                </span>
              </div>

              {stats.dailySales.length === 0 ? (
                <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-[#262a36] bg-[#0f1117] text-sm text-[#6b7280]">
                  No confirmed sales recorded in this period yet.
                </div>
              ) : (
                <div className="overflow-x-auto pb-2">
                  <div className="flex h-56 min-w-[320px] items-end gap-1.5 rounded-xl border border-[#262a36] bg-[#0f1117] px-3 pb-3 pt-6">
                    {stats.dailySales.map((day, idx) => {
                      const heightPct =
                        day.revenueCents > 0
                          ? Math.max(8, Math.round((day.revenueCents / maxDailyRevenue) * 100))
                          : 2;
                      const showLabel =
                        stats.dailySales.length <= 10 ||
                        idx === 0 ||
                        idx === stats.dailySales.length - 1 ||
                        idx % 5 === 0;

                      return (
                        <div
                          key={day.date}
                          className="group relative flex h-full flex-1 flex-col items-center justify-end"
                        >
                          <div className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#374151] bg-[#1a1d26] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg group-hover:block">
                            {day.label}: {formatPrice(day.revenueCents)} ({day.orderCount} order
                            {day.orderCount === 1 ? '' : 's'})
                          </div>

                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full max-w-8 rounded-t-md transition-all ${
                              day.revenueCents > 0
                                ? 'bg-[#f59e0b] group-hover:bg-[#fbbf24]'
                                : 'bg-[#262a36]'
                            }`}
                          />

                          <span className="mt-2 h-4 truncate text-[10px] text-[#6b7280]">
                            {showLabel ? day.label : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Top 5 Products */}
            <section className="rounded-2xl border border-[#262a36] bg-[#1a1d26] p-6">
              <div className="mb-5 flex items-center gap-2">
                <Award className="h-5 w-5 text-[#f59e0b]" />
                <h3 className="text-base font-bold text-white">Top 5 Products</h3>
              </div>

              {stats.topProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#262a36] bg-[#0f1117] p-6 text-center text-xs text-[#6b7280]">
                  Top selling products will appear once paid orders are placed.
                </div>
              ) : (
                <div className="space-y-4">
                  {stats.topProducts.map((item, idx) => {
                    const widthPct = Math.max(
                      10,
                      Math.round((item.unitsSold / maxUnitsSold) * 100)
                    );
                    return (
                      <div key={item.productId} className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#f3f4f6]">
                            <span className="mr-1.5 font-mono text-[#f59e0b]">
                              #{idx + 1}
                            </span>
                            {item.productName}
                          </span>
                          <span className="shrink-0 font-bold text-white">
                            {item.unitsSold} sold
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f1117]">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-[#f59e0b]"
                          />
                        </div>
                        <p className="text-right text-[11px] text-[#9ca3af]">
                          {formatPrice(item.revenueCents)} revenue
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
