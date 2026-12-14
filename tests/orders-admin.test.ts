import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderStatus, Role } from '@prisma/client';
import { NextRequest } from 'next/server';
import { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';
import { signSessionToken, SESSION_COOKIE_NAME } from '../src/lib/auth';
import prisma from '../src/lib/prisma';
import { GET as getCustomerOrders } from '../src/app/api/orders/route';
import {
  GET as getAdminProducts,
  POST as createAdminProduct,
} from '../src/app/api/admin/products/route';
import {
  GET as getAdminCategories,
  POST as createAdminCategory,
} from '../src/app/api/admin/categories/route';
import { DELETE as deleteAdminCategory } from '../src/app/api/admin/categories/[id]/route';
import { GET as getAdminOrders } from '../src/app/api/admin/orders/route';
import { PUT as updateAdminOrderStatus } from '../src/app/api/admin/orders/[id]/route';
import { POST as uploadAdminImage } from '../src/app/api/admin/upload/route';

const mockTx = {
  order: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  product: {
    update: vi.fn(),
    updateMany: vi.fn(),
  },
};

vi.mock('../src/lib/prisma', () => ({
  default: {
    order: {
      findMany: vi.fn(),
    },
    orderItem: {
      count: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    category: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx)
    ),
  },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

async function mockSession(role: Role | null, userId = 'usr_test_01') {
  const { cookies } = await import('next/headers');
  if (!role) {
    vi.mocked(cookies).mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ReadonlyRequestCookies);
    return;
  }

  const token = await signSessionToken({
    id: userId,
    email: role === Role.ADMIN ? 'admin@azertystudio.com' : 'customer@azertystudio.com',
    name: role === Role.ADMIN ? 'Admin' : 'Alex Gamer',
    role,
  });

  vi.mocked(cookies).mockResolvedValue({
    get: vi.fn().mockReturnValue({ value: token, name: SESSION_COOKIE_NAME }),
  } as unknown as ReadonlyRequestCookies);
}

describe('A8 & A9: Order History & Administration Panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('A8: Customer Order History', () => {
    it('returns 401 when unauthenticated', async () => {
      await mockSession(null);
      const res = await getCustomerOrders();
      expect(res.status).toBe(401);
    });

    it('returns only orders belonging to the authenticated user', async () => {
      await mockSession(Role.CUSTOMER, 'usr_cust_123');
      vi.mocked(prisma.order.findMany).mockResolvedValueOnce([
        {
          id: 'ord_1',
          orderNumber: 'AZ-100001',
          userId: 'usr_cust_123',
          customerEmail: 'customer@azertystudio.com',
          customerName: 'Alex Gamer',
          shippingAddress: { city: 'Bucharest', country: 'Romania' },
          status: OrderStatus.PAID,
          totalAmount: 18999,
          stripePaymentIntentId: 'pi_123',
          stripeSessionId: 'cs_123',
          createdAt: new Date('2026-12-01T10:00:00Z'),
          updatedAt: new Date('2026-12-01T10:05:00Z'),
          items: [
            {
              id: 'oi_1',
              orderId: 'ord_1',
              productId: 'prod_1',
              productName: 'AZERTY Apex 75 Wireless',
              quantity: 1,
              unitPrice: 18999,
              createdAt: new Date('2026-12-01T10:00:00Z'),
            },
          ],
        },
      ] as never);

      const res = await getCustomerOrders();
      expect(res.status).toBe(200);
      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'usr_cust_123' },
        })
      );

      const data = await res.json();
      expect(data.orders).toHaveLength(1);
      expect(data.orders[0].orderNumber).toBe('AZ-100001');
      expect(data.orders[0].items[0].productName).toBe('AZERTY Apex 75 Wireless');
    });
  });

  describe('A9 & A10: Server-Side Admin Role Enforcement', () => {
    it('blocks unauthenticated requests with 401 across admin endpoints', async () => {
      await mockSession(null);

      const resProducts = await getAdminProducts(
        new NextRequest('http://localhost:3000/api/admin/products')
      );
      const resCategories = await getAdminCategories();
      const resOrders = await getAdminOrders(
        new NextRequest('http://localhost:3000/api/admin/orders')
      );

      expect(resProducts.status).toBe(401);
      expect(resCategories.status).toBe(401);
      expect(resOrders.status).toBe(401);
    });

    it('blocks regular CUSTOMER users with 403 Forbidden across admin endpoints', async () => {
      await mockSession(Role.CUSTOMER, 'usr_regular');

      const resProducts = await getAdminProducts(
        new NextRequest('http://localhost:3000/api/admin/products')
      );
      const resCreateProd = await createAdminProduct(
        new Request('http://localhost:3000/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Test' }),
        })
      );
      const resCategories = await createAdminCategory(
        new Request('http://localhost:3000/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Deskmats' }),
        })
      );
      const resOrders = await getAdminOrders(
        new NextRequest('http://localhost:3000/api/admin/orders')
      );
      const resOrderPut = await updateAdminOrderStatus(
        new NextRequest('http://localhost:3000/api/admin/orders/ord_1', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'SHIPPED' }),
        }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );

      expect(resProducts.status).toBe(403);
      expect(resCreateProd.status).toBe(403);
      expect(resCategories.status).toBe(403);
      expect(resOrders.status).toBe(403);
      expect(resOrderPut.status).toBe(403);
    });
  });

  describe('A9: Admin Product, Category & Upload Management', () => {
    it('creates a product when ADMIN provides valid payload', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      vi.mocked(prisma.category.findUnique).mockResolvedValueOnce({
        id: 'cat_kb',
      } as never);
      vi.mocked(prisma.product.create).mockResolvedValueOnce({
        id: 'prod_new',
        name: 'AZERTY Neo 65',
        slug: 'azerty-neo-65',
        description: 'Custom 65% mechanical keyboard.',
        price: 15999,
        stock: 10,
        lowStockThreshold: 5,
        isFeatured: true,
        categoryId: 'cat_kb',
        images: ['/api/uploads/sample.png'],
        specs: { layout: '65%' },
        createdAt: new Date('2026-12-10T10:00:00Z'),
        updatedAt: new Date('2026-12-10T10:00:00Z'),
        category: { id: 'cat_kb', name: 'Keyboards', slug: 'keyboards' },
      } as never);

      const req = new Request('http://localhost:3000/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'AZERTY Neo 65',
          description: 'Custom 65% mechanical keyboard.',
          price: 15999,
          stock: 10,
          isFeatured: true,
          categoryId: 'cat_kb',
          images: ['/api/uploads/sample.png'],
          specs: { layout: '65%' },
        }),
      });

      const res = await createAdminProduct(req);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.product.slug).toBe('azerty-neo-65');
      expect(data.product.price).toBe(15999);
    });

    it('rejects negative product price with 400 Bad Request', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');

      const req = new Request('http://localhost:3000/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Invalid Board',
          description: 'Invalid price',
          price: -100,
          stock: 5,
          categoryId: 'cat_kb',
        }),
      });

      const res = await createAdminProduct(req);
      expect(res.status).toBe(400);
    });

    it('prevents deleting a category that still contains products (409)', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      vi.mocked(prisma.product.count).mockResolvedValueOnce(7);

      const res = await deleteAdminCategory(
        new NextRequest('http://localhost:3000/api/admin/categories/cat_kb', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'cat_kb' }) }
      );

      expect(res.status).toBe(409);
      expect(prisma.category.delete).not.toHaveBeenCalled();
    });

    it('rejects unsupported file types in image upload with 400', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      const formData = new FormData();
      const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
      formData.append('file', badFile);

      const req = new Request('http://localhost:3000/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      const res = await uploadAdminImage(req);
      expect(res.status).toBe(400);
    });
  });

  describe('A9 & A7: Admin Order Status Transitions & Stock Restoration', () => {
    it('transitions PAID -> SHIPPED without altering stock', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 'ord_paid',
        orderNumber: 'AZ-200',
        status: OrderStatus.PAID,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [{ id: 'oi_1', productId: 'prod_1', productName: 'Apex', quantity: 2, unitPrice: 9000 }],
      });
      mockTx.order.update.mockResolvedValueOnce({
        id: 'ord_paid',
        orderNumber: 'AZ-200',
        status: OrderStatus.SHIPPED,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [{ id: 'oi_1', productId: 'prod_1', productName: 'Apex', quantity: 2, unitPrice: 9000 }],
      });

      const res = await updateAdminOrderStatus(
        new NextRequest('http://localhost:3000/api/admin/orders/ord_paid', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: OrderStatus.SHIPPED }),
        }),
        { params: Promise.resolve({ id: 'ord_paid' }) }
      );

      expect(res.status).toBe(200);
      expect(mockTx.product.update).not.toHaveBeenCalled();
      const data = await res.json();
      expect(data.order.status).toBe(OrderStatus.SHIPPED);
    });

    it('restores stock when cancelling a PAID order', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 'ord_paid',
        orderNumber: 'AZ-201',
        status: OrderStatus.PAID,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          { id: 'oi_1', productId: 'prod_1', productName: 'Apex 75', quantity: 2, unitPrice: 9000 },
          { id: 'oi_2', productId: 'prod_2', productName: 'Switches', quantity: 3, unitPrice: 300 },
        ],
      });
      mockTx.order.update.mockResolvedValueOnce({
        id: 'ord_paid',
        orderNumber: 'AZ-201',
        status: OrderStatus.CANCELLED,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [],
      });

      const res = await updateAdminOrderStatus(
        new NextRequest('http://localhost:3000/api/admin/orders/ord_paid', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: OrderStatus.CANCELLED }),
        }),
        { params: Promise.resolve({ id: 'ord_paid' }) }
      );

      expect(res.status).toBe(200);
      expect(mockTx.product.update).toHaveBeenCalledWith({
        where: { id: 'prod_1' },
        data: { stock: { increment: 2 } },
      });
      expect(mockTx.product.update).toHaveBeenCalledWith({
        where: { id: 'prod_2' },
        data: { stock: { increment: 3 } },
      });
    });

    it('does not increment stock when cancelling an unpaid PENDING order', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 'ord_pending',
        orderNumber: 'AZ-202',
        status: OrderStatus.PENDING,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [{ id: 'oi_1', productId: 'prod_1', productName: 'Apex 75', quantity: 2, unitPrice: 9000 }],
      });
      mockTx.order.update.mockResolvedValueOnce({
        id: 'ord_pending',
        orderNumber: 'AZ-202',
        status: OrderStatus.CANCELLED,
        totalAmount: 18999,
        customerEmail: 'buyer@azertystudio.com',
        customerName: 'Buyer',
        shippingAddress: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [],
      });

      const res = await updateAdminOrderStatus(
        new NextRequest('http://localhost:3000/api/admin/orders/ord_pending', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: OrderStatus.CANCELLED }),
        }),
        { params: Promise.resolve({ id: 'ord_pending' }) }
      );

      expect(res.status).toBe(200);
      expect(mockTx.product.update).not.toHaveBeenCalled();
    });

    it('rejects invalid transitions like DELIVERED -> PAID with 400', async () => {
      await mockSession(Role.ADMIN, 'usr_admin');
      mockTx.order.findUnique.mockResolvedValueOnce({
        id: 'ord_deliv',
        orderNumber: 'AZ-203',
        status: OrderStatus.DELIVERED,
        items: [],
      });

      const res = await updateAdminOrderStatus(
        new NextRequest('http://localhost:3000/api/admin/orders/ord_deliv', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: OrderStatus.PAID }),
        }),
        { params: Promise.resolve({ id: 'ord_deliv' }) }
      );

      expect(res.status).toBe(400);
    });
  });
});
