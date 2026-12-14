import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderStatus, Role } from '@prisma/client';
import { NextRequest } from 'next/server';
import { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';
import { signSessionToken, SESSION_COOKIE_NAME } from '../src/lib/auth';
import {
  rankSimilarProducts,
  rankFrequentlyBoughtTogether,
  type ProductWithCategory,
} from '../src/lib/recommendations';
import { computeSalesStats } from '../src/lib/admin-stats';
import prisma from '../src/lib/prisma';
import { GET as getProductDetailHandler } from '../src/app/api/products/[slug]/route';
import { GET as getAdminStatsHandler } from '../src/app/api/admin/stats/route';

vi.mock('../src/lib/prisma', () => ({
  default: {
    product: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    order: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

async function mockSession(role: Role | null) {
  const { cookies } = await import('next/headers');
  if (!role) {
    vi.mocked(cookies).mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ReadonlyRequestCookies);
    return;
  }

  const token = await signSessionToken({
    id: 'usr_1',
    email: 'admin@azertystudio.com',
    name: 'Admin',
    role,
  });

  vi.mocked(cookies).mockResolvedValue({
    get: vi.fn().mockReturnValue({ value: token, name: SESSION_COOKIE_NAME }),
  } as unknown as ReadonlyRequestCookies);
}

function makeProduct(overrides: Partial<ProductWithCategory>): ProductWithCategory {
  return {
    id: 'prod_default',
    name: 'Default Product',
    slug: 'default-product',
    description: 'Description',
    price: 10000,
    stock: 10,
    lowStockThreshold: 5,
    isFeatured: false,
    categoryId: 'cat_kb',
    images: [],
    specs: {},
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    category: { id: 'cat_kb', name: 'Keyboards', slug: 'keyboards' },
    ...overrides,
  };
}

describe('B2 & B4: Recommendations & Sales Analytics Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('B2: Algorithmic Recommendations', () => {
    const target = makeProduct({
      id: 'kb_75',
      name: 'AZERTY Apex 75 Wireless',
      price: 18999,
      categoryId: 'cat_kb',
      category: { id: 'cat_kb', name: 'Keyboards', slug: 'keyboards' },
      specs: { layout: '75%', mount: 'Gasket Mount', connectivity: 'Tri-Mode' },
    });

    const similarBoard = makeProduct({
      id: 'kb_gasket',
      name: 'Studio Master 75',
      price: 19999,
      categoryId: 'cat_kb',
      category: { id: 'cat_kb', name: 'Keyboards', slug: 'keyboards' },
      specs: { layout: '75%', mount: 'Gasket Mount' },
    });

    const differentBoard = makeProduct({
      id: 'kb_60',
      name: 'Mini 60 Tray',
      price: 9000,
      categoryId: 'cat_kb',
      category: { id: 'cat_kb', name: 'Keyboards', slug: 'keyboards' },
      specs: { layout: '60%', mount: 'Tray Mount' },
    });

    const keycapSet = makeProduct({
      id: 'kc_pbt',
      name: 'Botanical Cherry PBT Keycaps',
      price: 5999,
      categoryId: 'cat_kc',
      category: { id: 'cat_kc', name: 'Keycaps', slug: 'keycaps' },
      specs: { profile: 'Cherry', compatibility: '65%, 75%, TKL' },
    });

    const switchPack = makeProduct({
      id: 'sw_oil',
      name: 'Gateron Oil King (70)',
      price: 4899,
      categoryId: 'cat_sw',
      category: { id: 'cat_sw', name: 'Switches', slug: 'switches' },
      specs: { type: 'Linear', pins: '5-Pin' },
    });

    const wristRest = makeProduct({
      id: 'acc_rest',
      name: 'Walnut Wrist Rest 75%',
      price: 2899,
      categoryId: 'cat_acc',
      category: { id: 'cat_acc', name: 'Accessories', slug: 'accessories' },
      specs: { compatibility: '75% / TKL' },
    });

    const candidates = [similarBoard, differentBoard, keycapSet, switchPack, wristRest];

    it('ranks similar products by matching category and spec attributes', () => {
      const ranked = rankSimilarProducts(target, [target, ...candidates], 3);
      expect(ranked).toHaveLength(3);
      expect(ranked.map((p) => p.id)).not.toContain(target.id);
      expect(ranked[0].id).toBe('kb_gasket');
      expect(ranked[1].id).toBe('kb_60');
    });

    it('prioritizes order co-purchases for Frequently Bought Together and fills via compatibility', () => {
      const coPurchases = new Map<string, number>([['acc_rest', 4]]);
      const ranked = rankFrequentlyBoughtTogether(target, candidates, coPurchases, 3);

      expect(ranked).toHaveLength(3);
      expect(ranked[0].id).toBe('acc_rest');
      expect(['kc_pbt', 'sw_oil']).toContain(ranked[1].id);
    });

    it('returns similarProducts and frequentlyBoughtTogether from GET /api/products/[slug]', async () => {
      vi.mocked(prisma.product.findUnique).mockResolvedValueOnce(target as never);
      vi.mocked(prisma.product.findMany).mockResolvedValueOnce(candidates as never);
      vi.mocked(prisma.order.findMany).mockResolvedValueOnce([
        { items: [{ productId: 'kb_75' }, { productId: 'sw_oil' }] },
      ] as never);

      const res = await getProductDetailHandler(
        new NextRequest('http://localhost:3000/api/products/azerty-apex-75-wireless'),
        { params: Promise.resolve({ slug: 'azerty-apex-75-wireless' }) }
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.product.id).toBe('kb_75');
      expect(data.similarProducts).toHaveLength(3);
      expect(data.frequentlyBoughtTogether[0].id).toBe('sw_oil');
    });
  });

  describe('B4: Sales Analytics Dashboard', () => {
    it('blocks non-admin access with 401 and 403', async () => {
      await mockSession(null);
      const unauthRes = await getAdminStatsHandler(
        new NextRequest('http://localhost:3000/api/admin/stats?interval=7d')
      );
      expect(unauthRes.status).toBe(401);

      await mockSession(Role.CUSTOMER);
      const forbiddenRes = await getAdminStatsHandler(
        new NextRequest('http://localhost:3000/api/admin/stats?interval=7d')
      );
      expect(forbiddenRes.status).toBe(403);
    });

    it('rejects invalid interval parameter with 400', async () => {
      await mockSession(Role.ADMIN);
      const res = await getAdminStatsHandler(
        new NextRequest('http://localhost:3000/api/admin/stats?interval=99d')
      );
      expect(res.status).toBe(400);
    });

    it('computes revenue, AOV, 7-day daily buckets, and top 5 products accurately', () => {
      const now = new Date('2026-12-14T12:00:00Z');
      const orders = [
        {
          status: OrderStatus.PAID,
          totalAmount: 20000,
          createdAt: new Date('2026-12-14T09:00:00Z'),
          items: [
            { productId: 'p1', productName: 'Prod 1', quantity: 2, unitPrice: 10000 },
          ],
        },
        {
          status: OrderStatus.DELIVERED,
          totalAmount: 10000,
          createdAt: new Date('2026-12-12T15:00:00Z'),
          items: [
            { productId: 'p2', productName: 'Prod 2', quantity: 5, unitPrice: 2000 },
            { productId: 'p3', productName: 'Prod 3', quantity: 1, unitPrice: 1000 },
            { productId: 'p4', productName: 'Prod 4', quantity: 4, unitPrice: 1000 },
            { productId: 'p5', productName: 'Prod 5', quantity: 3, unitPrice: 1000 },
            { productId: 'p6', productName: 'Prod 6', quantity: 6, unitPrice: 1000 },
          ],
        },
        {
          status: OrderStatus.CANCELLED,
          totalAmount: 99999,
          createdAt: new Date('2026-12-14T10:00:00Z'),
          items: [
            { productId: 'p_cancel', productName: 'Cancelled', quantity: 50, unitPrice: 1000 },
          ],
        },
        {
          status: OrderStatus.PENDING,
          totalAmount: 5000,
          createdAt: new Date('2026-12-14T11:00:00Z'),
          items: [],
        },
      ];

      const stats = computeSalesStats(orders, '7d', now);
      expect(stats.totalRevenue).toBe(30000);
      expect(stats.ordersCount).toBe(2);
      expect(stats.avgOrderValue).toBe(15000);
      expect(stats.activeOrders).toBe(2); // PAID + PENDING
      expect(stats.dailySales).toHaveLength(7);
      expect(stats.dailySales[6].revenueCents).toBe(20000);
      expect(stats.dailySales[4].revenueCents).toBe(10000);
      expect(stats.topProducts).toHaveLength(5);
      expect(stats.topProducts[0].productId).toBe('p6');
      expect(stats.topProducts[1].productId).toBe('p2');
    });

    it('returns computed stats JSON from GET /api/admin/stats for ADMIN', async () => {
      await mockSession(Role.ADMIN);
      vi.mocked(prisma.order.findMany).mockResolvedValueOnce([
        {
          status: OrderStatus.PAID,
          totalAmount: 18999,
          createdAt: new Date(),
          items: [
            { productId: 'p1', productName: 'Apex 75', quantity: 1, unitPrice: 18999 },
          ],
        },
      ] as never);

      const res = await getAdminStatsHandler(
        new NextRequest('http://localhost:3000/api/admin/stats?interval=30d')
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.interval).toBe('30d');
      expect(data.totalRevenue).toBe(18999);
      expect(data.avgOrderValue).toBe(18999);
      expect(data.dailySales).toHaveLength(30);
      expect(data.topProducts[0].productName).toBe('Apex 75');
    });
  });
});
