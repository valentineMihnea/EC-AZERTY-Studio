import type { OrderStatus } from '@prisma/client';

export interface OrderItemDTO {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderShippingInfo {
  fullName?: string;
  phone?: string;
  street?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  deliveryMethod?: string;
  deliveryLabel?: string;
  subtotalCents?: number;
  shippingCents?: number;
  discountCode?: string;
  discountCents?: number;
}

export interface OrderHistoryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  customerEmail: string;
  customerName: string | null;
  shippingAddress: OrderShippingInfo | null;
  itemsCount: number;
  items: OrderItemDTO[];
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'New (Pending)',
    badgeClass: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
  },
  PAID: {
    label: 'Paid',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
  },
  PROCESSING: {
    label: 'Processing',
    badgeClass: 'border-cyan-500/30 bg-cyan-500/15 text-cyan-400',
  },
  SHIPPED: {
    label: 'Shipped',
    badgeClass: 'border-blue-500/30 bg-blue-500/15 text-blue-400',
  },
  DELIVERED: {
    label: 'Delivered',
    badgeClass: 'border-purple-500/30 bg-purple-500/15 text-purple-400',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'border-rose-500/30 bg-rose-500/15 text-rose-400',
  },
};

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};
