import { Order, OrderItem, OrderStatus } from '@prisma/client';
import prisma from '@/lib/prisma';

export type StatsInterval = '7d' | '30d' | 'all';

export interface DailySalesPoint {
  date: string;
  label: string;
  revenueCents: number;
  orderCount: number;
}

export interface TopProductStat {
  productId: string;
  productName: string;
  unitsSold: number;
  revenueCents: number;
}

export interface AdminSalesStatsDTO {
  interval: StatsInterval;
  totalRevenue: number;
  ordersCount: number;
  activeOrders: number;
  avgOrderValue: number;
  dailySales: DailySalesPoint[];
  topProducts: TopProductStat[];
}

export const REVENUE_ORDER_STATUSES = new Set<OrderStatus>([
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
]);

const ACTIVE_ORDER_STATUSES = new Set<OrderStatus>([
  OrderStatus.PENDING,
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
]);

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const d = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  return d.toLocaleDateString('en-GB', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function getIntervalStartDate(
  interval: StatsInterval,
  now = new Date()
): Date | null {
  if (interval === 'all') return null;
  const days = interval === '7d' ? 7 : 30;
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

export function computeSalesStats(
  orders: Array<
    Pick<Order, 'status' | 'totalAmount' | 'createdAt'> & {
      items: Array<Pick<OrderItem, 'productId' | 'productName' | 'quantity' | 'unitPrice'>>;
    }
  >,
  interval: StatsInterval,
  now = new Date()
): AdminSalesStatsDTO {
  const startDate = getIntervalStartDate(interval, now);

  const inInterval = startDate
    ? orders.filter((order) => order.createdAt >= startDate)
    : orders;

  const activeOrders = inInterval.filter((order) =>
    ACTIVE_ORDER_STATUSES.has(order.status)
  ).length;

  const revenueOrders = inInterval.filter((order) =>
    REVENUE_ORDER_STATUSES.has(order.status)
  );

  const totalRevenue = revenueOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0
  );
  const ordersCount = revenueOrders.length;
  const avgOrderValue =
    ordersCount > 0 ? Math.round(totalRevenue / ordersCount) : 0;

  // Daily sales buckets
  const dailyMap = new Map<string, { revenueCents: number; orderCount: number }>();

  if (interval === '7d' || interval === '30d') {
    const days = interval === '7d' ? 7 : 30;
    const cursor = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    cursor.setUTCDate(cursor.getUTCDate() - (days - 1));

    for (let i = 0; i < days; i += 1) {
      dailyMap.set(toUtcDateKey(cursor), { revenueCents: 0, orderCount: 0 });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  for (const order of revenueOrders) {
    const dateKey = toUtcDateKey(order.createdAt);
    const prev = dailyMap.get(dateKey) ?? { revenueCents: 0, orderCount: 0 };
    dailyMap.set(dateKey, {
      revenueCents: prev.revenueCents + order.totalAmount,
      orderCount: prev.orderCount + 1,
    });
  }

  const dailySales: DailySalesPoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      label: formatDayLabel(date),
      revenueCents: stats.revenueCents,
      orderCount: stats.orderCount,
    }));

  // Top 5 products by units sold (tie-break by revenue)
  const productMap = new Map<string, TopProductStat>();
  for (const order of revenueOrders) {
    for (const item of order.items) {
      const prev = productMap.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        unitsSold: 0,
        revenueCents: 0,
      };
      productMap.set(item.productId, {
        productId: item.productId,
        productName: item.productName,
        unitsSold: prev.unitsSold + item.quantity,
        revenueCents: prev.revenueCents + item.unitPrice * item.quantity,
      });
    }
  }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueCents - a.revenueCents)
    .slice(0, 5);

  return {
    interval,
    totalRevenue,
    ordersCount,
    activeOrders,
    avgOrderValue,
    dailySales,
    topProducts,
  };
}

export async function getAdminSalesStats(
  interval: StatsInterval
): Promise<AdminSalesStatsDTO> {
  const startDate = getIntervalStartDate(interval);

  const orders = await prisma.order.findMany({
    where: startDate ? { createdAt: { gte: startDate } } : undefined,
    orderBy: { createdAt: 'asc' },
    include: {
      items: {
        select: {
          productId: true,
          productName: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
  });

  return computeSalesStats(orders, interval);
}
