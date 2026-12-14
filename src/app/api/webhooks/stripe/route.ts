import { NextResponse } from 'next/server';
import { Order, OrderItem, OrderStatus } from '@prisma/client';
import type Stripe from 'stripe';
import prisma from '@/lib/prisma';
import { getStripeClient, getStripeWebhookSecret } from '@/lib/stripe';
import { toOrderHistoryDTO } from '@/lib/orders';
import { sendOrderConfirmationEmail } from '@/lib/email';

class InsufficientStockWebhookError extends Error {
  constructor(productName: string) {
    super(`Insufficient stock for ${productName}`);
    this.name = 'InsufficientStockWebhookError';
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json(
      { error: 'Missing stripe-signature header' },
      { status: 400 }
    );
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'Unable to read webhook payload' },
      { status: 400 }
    );
  }

  const stripe = getStripeClient();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      getStripeWebhookSecret()
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid signature';
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${message}` },
      { status: 400 }
    );
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    if (session.payment_status !== 'paid') {
      await prisma.$transaction(async (tx) => {
        const already = await tx.stripeEvent.findUnique({
          where: { id: event.id },
        });
        if (!already) {
          await tx.stripeEvent.create({
            data: { id: event.id, type: event.type },
          });
        }
      });
      return NextResponse.json({ received: true }, { status: 200 });
    }

    let confirmedOrder: (Order & { items: OrderItem[] }) | null = null;

    try {
      confirmedOrder = await prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stripeEvent.findUnique({
          where: { id: event.id },
        });
        if (existingEvent) {
          return null;
        }

        await tx.stripeEvent.create({
          data: { id: event.id, type: event.type },
        });

        const orderId = session.metadata?.orderId;
        const order = await tx.order.findFirst({
          where: orderId ? { id: orderId } : { stripeSessionId: session.id },
          include: { items: true },
        });

        if (!order || order.status !== OrderStatus.PENDING) {
          return null;
        }

        for (const item of order.items) {
          const updated = await tx.product.updateMany({
            where: {
              id: item.productId,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (updated.count === 0) {
            throw new InsufficientStockWebhookError(item.productName);
          }
        }

        if (session.metadata?.discountId) {
          const maxUses = Number(session.metadata.discountMaxUses || '0');
          await tx.discountCode.updateMany({
            where: {
              id: session.metadata.discountId,
              isActive: true,
              ...(Number.isFinite(maxUses) && maxUses > 0
                ? { usedCount: { lt: maxUses } }
                : {}),
            },
            data: {
              usedCount: { increment: 1 },
            },
          });
        }

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.PAID,
            stripePaymentIntentId: paymentIntentId,
          },
        });

        if (order.userId) {
          await tx.cartItem.deleteMany({
            where: { userId: order.userId },
          });
        }

        return {
          ...order,
          status: OrderStatus.PAID,
          stripePaymentIntentId: paymentIntentId,
        };
      });
    } catch (error) {
      if (error instanceof InsufficientStockWebhookError) {
        if (paymentIntentId) {
          try {
            await stripe.refunds.create({ payment_intent: paymentIntentId });
          } catch (refundError) {
            console.error(
              'Automatic Stripe refund failed after stock conflict:',
              refundError
            );
          }
        }
        return NextResponse.json({ error: error.message }, { status: 409 });
      }

      console.error('Stripe webhook transaction error:', error);
      return NextResponse.json(
        { error: 'Failed to process payment confirmation' },
        { status: 500 }
      );
    }

    if (confirmedOrder && confirmedOrder.createdAt && confirmedOrder.updatedAt) {
      try {
        await sendOrderConfirmationEmail(toOrderHistoryDTO(confirmedOrder));
      } catch (emailError) {
        console.error('Failed to send order confirmation email:', emailError);
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  }

  // Record other handled/informational events idempotently without marking orders PAID
  if (
    event.type === 'checkout.session.async_payment_failed' ||
    event.type === 'payment_intent.payment_failed'
  ) {
    await prisma.$transaction(async (tx) => {
      const existingEvent = await tx.stripeEvent.findUnique({
        where: { id: event.id },
      });
      if (!existingEvent) {
        await tx.stripeEvent.create({
          data: { id: event.id, type: event.type },
        });
      }
    });
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
