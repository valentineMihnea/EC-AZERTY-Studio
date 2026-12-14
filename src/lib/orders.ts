import { Order, OrderItem, OrderStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { HttpError } from '@/lib/api-helpers';
import {
  ALLOWED_ORDER_TRANSITIONS,
  ORDER_STATUS_META,
  OrderHistoryDTO,
  OrderItemDTO,
  OrderShippingInfo,
} from '@/lib/order-types';

export {
  ALLOWED_ORDER_TRANSITIONS,
  ORDER_STATUS_META,
  type OrderHistoryDTO,
  type OrderItemDTO,
  type OrderShippingInfo,
};

const STOCK_DEDUCTED_STATUSES = new Set<OrderStatus>([
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
]);

function parseShippingInfo(raw: unknown): OrderShippingInfo | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  return raw as OrderShippingInfo;
}

export function toOrderHistoryDTO(
  order: Order & { items: OrderItem[] }
): OrderHistoryDTO {
  const items: OrderItemDTO[] = order.items.map((item) => ({
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }));

  const itemsCount = items.reduce((acc, item) => acc + item.quantity, 0);

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalAmount: order.totalAmount,
    customerEmail: order.customerEmail,
    customerName: order.customerName,
    shippingAddress: parseShippingInfo(order.shippingAddress),
    itemsCount,
    items,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

/**
 * Transitions an order status inside an ACID transaction, decrementing stock when moving
 * from PENDING to a paid status or restoring stock when cancelling a stock-deducted order.
 */
export async function transitionOrderStatusWithStock(
  orderId: string,
  nextStatus: OrderStatus
): Promise<Order & { items: OrderItem[] }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!existing) {
      throw new HttpError('Order not found', 404);
    }

    if (existing.status === nextStatus) {
      return existing;
    }

    const allowed = ALLOWED_ORDER_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new HttpError(
        `Invalid status transition from ${existing.status} to ${nextStatus}`,
        400
      );
    }

    const wasStockDeducted = STOCK_DEDUCTED_STATUSES.has(existing.status);
    const willBeStockDeducted = STOCK_DEDUCTED_STATUSES.has(nextStatus);

    if (!wasStockDeducted && willBeStockDeducted) {
      for (const item of existing.items) {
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
          throw new HttpError(
            `Insufficient stock to confirm item "${item.productName}"`,
            409
          );
        }
      }
    } else if (wasStockDeducted && nextStatus === OrderStatus.CANCELLED) {
      for (const item of existing.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
          },
        });
      }
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status: nextStatus },
      include: { items: true },
    });
  });
}
