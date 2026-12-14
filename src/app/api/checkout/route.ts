import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { OrderStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { getStripeClient } from '@/lib/stripe';
import {
  validateAndCalculateDiscount,
  type ValidatedDiscountDTO,
} from '@/lib/discounts';
import {
  calculateShippingCents,
  getDeliveryMethodOption,
  type OrderShippingSnapshot,
} from '@/lib/shipping';
import {
  assertSameOrigin,
  CheckoutRequestSchema,
  parseWithSchema,
} from '@/lib/validation';

function getAppOrigin(request: Request): string {
  if (process.env.NEXTAUTH_URL) {
    try {
      return new URL(process.env.NEXTAUTH_URL).origin;
    } catch {
      // Fallback to request origin
    }
  }
  return new URL(request.url).origin;
}

function generateOrderNumber(): string {
  const timePart = Date.now().toString().slice(-4);
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `AZ-${timePart}${randPart}`;
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();
    const body = await parseJsonBody(request);
    const { shippingAddress, deliveryMethod, promoCode } = parseWithSchema(
      CheckoutRequestSchema,
      body
    );

    const cartItems = await prisma.cartItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
          },
        },
      },
    });

    if (cartItems.length === 0) {
      throw new HttpError('Your shopping cart is empty', 400);
    }

    for (const item of cartItems) {
      if (item.product.stock < item.quantity) {
        throw new HttpError(
          `Insufficient stock for ${item.product.name} (${item.product.stock} available)`,
          400
        );
      }
    }

    const subtotalCents = cartItems.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );

    let appliedDiscount: ValidatedDiscountDTO | null = null;
    if (promoCode && promoCode.trim().length > 0) {
      appliedDiscount = await validateAndCalculateDiscount(
        promoCode,
        subtotalCents
      );
    }

    const discountCents = appliedDiscount?.discountAmountCents ?? 0;
    const shippingCents = calculateShippingCents(subtotalCents, deliveryMethod);
    const totalAmount = Math.max(0, subtotalCents - discountCents + shippingCents);
    const deliveryOption = getDeliveryMethodOption(deliveryMethod);

    const shippingSnapshot: OrderShippingSnapshot = {
      ...shippingAddress,
      deliveryMethod,
      deliveryLabel: deliveryOption.label,
      subtotalCents,
      shippingCents,
      ...(appliedDiscount
        ? {
            discountCode: appliedDiscount.code,
            discountCents,
          }
        : {}),
    };

    const orderNumber = generateOrderNumber();

    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: user.id,
        customerEmail: user.email,
        customerName: shippingAddress.fullName || user.name,
        shippingAddress: JSON.parse(JSON.stringify(shippingSnapshot)),
        status: OrderStatus.PENDING,
        totalAmount,
        items: {
          create: cartItems.map((item) => ({
            productId: item.product.id,
            productName: item.product.name,
            quantity: item.quantity,
            unitPrice: item.product.price,
          })),
        },
      },
    });

    const stripe = getStripeClient();
    const origin = getAppOrigin(request);

    const lineItems = cartItems.map((item) => ({
      price_data: {
        currency: 'eur',
        product_data: {
          name: item.product.name,
        },
        unit_amount: item.product.price,
      },
      quantity: item.quantity,
    }));

    if (shippingCents > 0) {
      lineItems.push({
        price_data: {
          currency: 'eur',
          product_data: {
            name: deliveryOption.label,
          },
          unit_amount: shippingCents,
        },
        quantity: 1,
      });
    }

    let session;
    try {
      let stripeDiscounts: Array<{ coupon: string }> | undefined;
      if (appliedDiscount && discountCents > 0) {
        const coupon = await stripe.coupons.create({
          amount_off: discountCents,
          currency: 'eur',
          duration: 'once',
          name: `Promo ${appliedDiscount.code}`,
        });
        stripeDiscounts = [{ coupon: coupon.id }];
      }

      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: user.email,
        line_items: lineItems,
        ...(stripeDiscounts ? { discounts: stripeDiscounts } : {}),
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          userId: user.id,
          ...(appliedDiscount
            ? {
                discountId: appliedDiscount.id,
                discountCode: appliedDiscount.code,
                discountMaxUses: String(appliedDiscount.maxUses),
              }
            : {}),
        },
        success_url: `${origin}/checkout/success?orderNumber=${encodeURIComponent(order.orderNumber)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout/cancel?orderNumber=${encodeURIComponent(order.orderNumber)}`,
      });
    } catch (stripeError) {
      // Remove orphan PENDING draft if Stripe session creation failed before redirect
      await prisma.order.delete({ where: { id: order.id } }).catch(() => undefined);
      throw stripeError;
    }

    if (!session.url) {
      await prisma.order.delete({ where: { id: order.id } }).catch(() => undefined);
      throw new HttpError('Stripe did not return a checkout URL', 502);
    }

    await prisma.order.update({
      where: { id: order.id },
      data: { stripeSessionId: session.id },
    });

    return NextResponse.json(
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        checkoutUrl: session.url,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to initiate checkout');
  }
}
