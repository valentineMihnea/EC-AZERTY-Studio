import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderStatus, Role } from '@prisma/client';
import { NextRequest } from 'next/server';
import { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';
import { signSessionToken, SESSION_COOKIE_NAME } from '../src/lib/auth';
import { calculateShippingCents } from '../src/lib/shipping';
import { mergeGuestCartToUser, CART_SESSION_COOKIE_NAME } from '../src/lib/cart';
import prisma from '../src/lib/prisma';
import { GET as getCartHandler, POST as addCartHandler } from '../src/app/api/cart/route';
import {
  PATCH as patchCartHandler,
  DELETE as deleteCartHandler,
} from '../src/app/api/cart/[id]/route';
import { POST as checkoutHandler } from '../src/app/api/checkout/route';
import { POST as stripeWebhookHandler } from '../src/app/api/webhooks/stripe/route';
import { GET as getProductsHandler } from '../src/app/api/products/route';

const mockTx = {
  cartItem: {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  stripeEvent: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  order: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  product: {
    updateMany: vi.fn(),
  },
};

const mockStripeSessionsCreate = vi.fn();
const mockStripeConstructEvent = vi.fn();
const mockStripeRefundsCreate = vi.fn();

vi.mock('../src/lib/stripe', () => ({
  getStripeClient: () => ({
    checkout: {
      sessions: {
        create: mockStripeSessionsCreate,
      },
    },
    webhooks: {
      constructEvent: mockStripeConstructEvent,
    },
    refunds: {
      create: mockStripeRefundsCreate,
    },
  }),
  getStripeWebhookSecret: () => 'whsec_test_secret',
}));

vi.mock('../src/lib/prisma', () => ({
  default: {
    product: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    cartItem: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    order: {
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

async function mockAuthSession(userId: string | null, role: Role = Role.CUSTOMER) {
  const { cookies } = await import('next/headers');
  if (!userId) {
    vi.mocked(cookies).mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
    } as unknown as ReadonlyRequestCookies);
    return;
  }

  const token = await signSessionToken({
    id: userId,
    email: 'buyer@azertystudio.com',
    name: 'Alex Gamer',
    role,
  });

  vi.mocked(cookies).mockResolvedValue({
    get: vi.fn((name: string) =>
      name === SESSION_COOKIE_NAME ? { value: token, name } : undefined
    ),
  } as unknown as ReadonlyRequestCookies);
}

describe('A3, A5, A6, A7, A10 & B1: Cart, Totals, Stripe Webhook & Filters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('A3: Shopping Cart & Stock Validation', () => {
    it('adds item to guest cart, calculates subtotal on server, and sets session cookie', async () => {
      await mockAuthSession(null);

      vi.mocked(prisma.product.findUnique).mockResolvedValueOnce({
        id: 'prod_apex',
        name: 'AZERTY Apex 75 Wireless',
        stock: 10,
      } as never);
      vi.mocked(prisma.cartItem.findFirst).mockResolvedValueOnce(null);
      vi.mocked(prisma.cartItem.create).mockResolvedValueOnce({ id: 'ci_1' } as never);
      vi.mocked(prisma.cartItem.findMany).mockResolvedValueOnce([
        {
          id: 'ci_1',
          quantity: 1,
          product: {
            id: 'prod_apex',
            slug: 'azerty-apex-75-wireless',
            name: 'AZERTY Apex 75 Wireless',
            price: 18999,
            stock: 10,
            images: ['/img/apex.png'],
          },
        },
      ] as never);

      const req = new Request('http://localhost:3000/api/cart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ productId: 'prod_apex', quantity: 1 }),
      });

      const res = await addCartHandler(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.itemCount).toBe(1);
      expect(data.subtotalCents).toBe(18999);
      expect(data.freeShippingEligible).toBe(true);
      expect(res.headers.get('set-cookie')).toContain(CART_SESSION_COOKIE_NAME);
    });

    it('rejects adding quantity above available stock with 400', async () => {
      await mockAuthSession('usr_1');

      vi.mocked(prisma.product.findUnique).mockResolvedValueOnce({
        id: 'prod_low',
        name: 'Valkyrie 65',
        stock: 2,
      } as never);
      vi.mocked(prisma.cartItem.findFirst).mockResolvedValueOnce({
        id: 'ci_existing',
        quantity: 2,
      } as never);

      const req = new Request('http://localhost:3000/api/cart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ productId: 'prod_low', quantity: 1 }),
      });

      const res = await addCartHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain('Only 2 unit(s)');
    });

    it('updates and removes cart items via PATCH and DELETE', async () => {
      await mockAuthSession('usr_1');

      vi.mocked(prisma.cartItem.findUnique).mockResolvedValueOnce({
        id: 'ci_1',
        userId: 'usr_1',
        sessionId: null,
        product: { name: 'Switches', stock: 5 },
      } as never);
      vi.mocked(prisma.cartItem.update).mockResolvedValueOnce({ id: 'ci_1', quantity: 3 } as never);
      vi.mocked(prisma.cartItem.findMany).mockResolvedValueOnce([
        {
          id: 'ci_1',
          quantity: 3,
          product: {
            id: 'prod_sw',
            slug: 'oil-king',
            name: 'Switches',
            price: 2000,
            stock: 5,
            images: [],
          },
        },
      ] as never);

      const patchRes = await patchCartHandler(
        new NextRequest('http://localhost:3000/api/cart/ci_1', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            origin: 'http://localhost:3000',
          },
          body: JSON.stringify({ quantity: 3 }),
        }),
        { params: Promise.resolve({ id: 'ci_1' }) }
      );

      expect(patchRes.status).toBe(200);
      const patched = await patchRes.json();
      expect(patched.subtotalCents).toBe(6000);
      expect(patched.freeShippingEligible).toBe(false);

      vi.mocked(prisma.cartItem.findUnique).mockResolvedValueOnce({
        id: 'ci_1',
        userId: 'usr_1',
        sessionId: null,
      } as never);
      vi.mocked(prisma.cartItem.delete).mockResolvedValueOnce({ id: 'ci_1' } as never);
      vi.mocked(prisma.cartItem.findMany).mockResolvedValueOnce([] as never);

      const delRes = await deleteCartHandler(
        new NextRequest('http://localhost:3000/api/cart/ci_1', {
          method: 'DELETE',
          headers: { origin: 'http://localhost:3000' },
        }),
        { params: Promise.resolve({ id: 'ci_1' }) }
      );
      expect(delRes.status).toBe(200);
      const deleted = await delRes.json();
      expect(deleted.items).toHaveLength(0);
    });

    it('persists authenticated user cart across reloads via GET /api/cart', async () => {
      await mockAuthSession('usr_persisted');
      vi.mocked(prisma.cartItem.findMany).mockResolvedValueOnce([
        {
          id: 'ci_p1',
          quantity: 2,
          product: {
            id: 'prod_1',
            slug: 'keycaps',
            name: 'Botanical Keycaps',
            price: 5999,
            stock: 18,
            images: [],
          },
        },
      ] as never);

      const res = await getCartHandler(new Request('http://localhost:3000/api/cart'));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(prisma.cartItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'usr_persisted' } })
      );
      expect(data.subtotalCents).toBe(11998);
      expect(data.freeShippingEligible).toBe(true);
    });

    it('merges guest cart items into user cart on login capped at available stock', async () => {
      mockTx.cartItem.findMany
        .mockResolvedValueOnce([
          { id: 'g1', productId: 'prod_1', quantity: 4, product: { id: 'prod_1', stock: 5 } },
        ])
        .mockResolvedValueOnce([
          { id: 'u1', productId: 'prod_1', quantity: 3 },
        ]);

      await mergeGuestCartToUser('guest_sess_1', 'usr_1');

      expect(mockTx.cartItem.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { quantity: 5 },
      });
      expect(mockTx.cartItem.deleteMany).toHaveBeenCalledWith({
        where: { sessionId: 'guest_sess_1' },
      });
    });

    it('blocks cross-site mutating cart requests with 403 (A10 CSRF)', async () => {
      await mockAuthSession('usr_1');
      const req = new Request('http://localhost:3000/api/cart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'sec-fetch-site': 'cross-site',
        },
        body: JSON.stringify({ productId: 'prod_1', quantity: 1 }),
      });

      const res = await addCartHandler(req);
      expect(res.status).toBe(403);
    });
  });

  describe('A5: Delivery Cost & Total Calculation', () => {
    it('computes standard vs express shipping accurately around €100 threshold', () => {
      expect(calculateShippingCents(5000, 'standard')).toBe(499);
      expect(calculateShippingCents(10000, 'standard')).toBe(499);
      expect(calculateShippingCents(10001, 'standard')).toBe(0);
      expect(calculateShippingCents(18999, 'express')).toBe(1299);
    });

    it('creates PENDING order with server-calculated total and returns Stripe session URL', async () => {
      await mockAuthSession('usr_buyer');
      vi.mocked(prisma.cartItem.findMany).mockResolvedValueOnce([
        {
          id: 'ci_1',
          quantity: 2,
          product: { id: 'prod_1', name: 'Switch Pack', price: 3000, stock: 10 },
        },
      ] as never);
      vi.mocked(prisma.order.create).mockResolvedValueOnce({
        id: 'ord_pending_1',
        orderNumber: 'AZ-TEST1',
      } as never);
      mockStripeSessionsCreate.mockResolvedValueOnce({
        id: 'cs_test_123',
        url: 'https://checkout.stripe.com/c/pay/cs_test_123',
      });
      vi.mocked(prisma.order.update).mockResolvedValueOnce({} as never);

      const req = new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          deliveryMethod: 'standard',
          shippingAddress: {
            fullName: 'Alex Gamer',
            phone: '+40700123456',
            street: 'Strada Academiei 14',
            city: 'Bucharest',
            postalCode: '010014',
            country: 'Romania',
          },
        }),
      });

      const res = await checkoutHandler(req);
      expect(res.status).toBe(200);
      expect(prisma.order.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: OrderStatus.PENDING,
            totalAmount: 6499, // 2 * 3000 + 499 standard shipping
          }),
        })
      );

      const data = await res.json();
      expect(data.orderNumber).toBe('AZ-TEST1');
      expect(data.checkoutUrl).toContain('checkout.stripe.com');
    });
  });

  describe('A6 & A7: Stripe Webhook Payment Confirmation, Idempotency & Concurrency', () => {
    it('rejects requests missing stripe-signature with 400', async () => {
      const req = new Request('http://localhost:3000/api/webhooks/stripe', {
        method: 'POST',
        body: '{}',
      });

      const res = await stripeWebhookHandler(req);
      expect(res.status).toBe(400);
    });

    it('marks order PAID, decrements stock atomically, and clears cart on verified checkout.session.completed', async () => {
      mockStripeConstructEvent.mockReturnValueOnce({
        id: 'evt_paid_1',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_123',
            payment_status: 'paid',
            payment_intent: 'pi_test_123',
            metadata: { orderId: 'ord_1' },
          },
        },
      });

      mockTx.stripeEvent.findUnique.mockResolvedValueOnce(null);
      mockTx.order.findFirst.mockResolvedValueOnce({
        id: 'ord_1',
        userId: 'usr_buyer',
        status: OrderStatus.PENDING,
        items: [{ productId: 'prod_1', productName: 'Apex 75', quantity: 2 }],
      });
      mockTx.product.updateMany.mockResolvedValueOnce({ count: 1 });

      const req = new Request('http://localhost:3000/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=valid' },
        body: '{"id":"evt_paid_1"}',
      });

      const res = await stripeWebhookHandler(req);
      expect(res.status).toBe(200);
      expect(mockTx.stripeEvent.create).toHaveBeenCalledWith({
        data: { id: 'evt_paid_1', type: 'checkout.session.completed' },
      });
      expect(mockTx.product.updateMany).toHaveBeenCalledWith({
        where: { id: 'prod_1', stock: { gte: 2 } },
        data: { stock: { decrement: 2 } },
      });
      expect(mockTx.order.update).toHaveBeenCalledWith({
        where: { id: 'ord_1' },
        data: { status: OrderStatus.PAID, stripePaymentIntentId: 'pi_test_123' },
      });
      expect(mockTx.cartItem.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'usr_buyer' },
      });
    });

    it('ignores duplicate Stripe webhook events idempotently without double-decrementing stock', async () => {
      mockStripeConstructEvent.mockReturnValueOnce({
        id: 'evt_dup_1',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_123',
            payment_status: 'paid',
            payment_intent: 'pi_test_123',
            metadata: { orderId: 'ord_1' },
          },
        },
      });

      mockTx.stripeEvent.findUnique.mockResolvedValueOnce({ id: 'evt_dup_1' });

      const req = new Request('http://localhost:3000/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=valid' },
        body: '{"id":"evt_dup_1"}',
      });

      const res = await stripeWebhookHandler(req);
      expect(res.status).toBe(200);
      expect(mockTx.product.updateMany).not.toHaveBeenCalled();
      expect(mockTx.order.update).not.toHaveBeenCalled();
    });

    it('prevents overselling last unit on concurrent checkout and triggers automatic refund (409)', async () => {
      mockStripeConstructEvent.mockReturnValueOnce({
        id: 'evt_race_1',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_race',
            payment_status: 'paid',
            payment_intent: 'pi_race_1',
            metadata: { orderId: 'ord_race' },
          },
        },
      });

      mockTx.stripeEvent.findUnique.mockResolvedValueOnce(null);
      mockTx.order.findFirst.mockResolvedValueOnce({
        id: 'ord_race',
        userId: 'usr_2',
        status: OrderStatus.PENDING,
        items: [{ productId: 'prod_last', productName: 'Last Board', quantity: 1 }],
      });
      mockTx.product.updateMany.mockResolvedValueOnce({ count: 0 });
      mockStripeRefundsCreate.mockResolvedValueOnce({ id: 're_123' });

      const req = new Request('http://localhost:3000/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=valid' },
        body: '{"id":"evt_race_1"}',
      });

      const res = await stripeWebhookHandler(req);
      expect(res.status).toBe(409);
      expect(mockTx.order.update).not.toHaveBeenCalled();
      expect(mockStripeRefundsCreate).toHaveBeenCalledWith({
        payment_intent: 'pi_race_1',
      });
    });

    it('leaves order unpaid and stock intact when payment_intent.payment_failed fires', async () => {
      mockStripeConstructEvent.mockReturnValueOnce({
        id: 'evt_fail_1',
        type: 'payment_intent.payment_failed',
        data: { object: { id: 'pi_fail' } },
      });
      mockTx.stripeEvent.findUnique.mockResolvedValueOnce(null);

      const req = new Request('http://localhost:3000/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=valid' },
        body: '{"id":"evt_fail_1"}',
      });

      const res = await stripeWebhookHandler(req);
      expect(res.status).toBe(200);
      expect(mockTx.order.update).not.toHaveBeenCalled();
      expect(mockTx.product.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('B1: Combinable Filtered Search & Sorting API', () => {
    it('applies category, price range, availability, and sorting parameters together', async () => {
      vi.mocked(prisma.product.count).mockResolvedValueOnce(1);
      vi.mocked(prisma.product.findMany).mockResolvedValueOnce([] as never);

      const req = new NextRequest(
        'http://localhost:3000/api/products?category=keyboards&minPrice=10000&maxPrice=25000&inStockOnly=true&sortBy=price-asc&page=1'
      );

      const res = await getProductsHandler(req);
      expect(res.status).toBe(200);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            category: { slug: 'keyboards' },
            price: { gte: 10000, lte: 25000 },
            stock: { gt: 0 },
          },
          orderBy: [{ price: 'asc' }],
        })
      );
    });
  });
});
