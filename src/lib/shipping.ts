import { FREE_SHIPPING_THRESHOLD_CENTS } from '@/lib/catalog';

export interface ShippingAddressDTO {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

export type DeliveryMethodId = 'standard' | 'express';

export interface OrderShippingSnapshot extends ShippingAddressDTO {
  deliveryMethod: DeliveryMethodId;
  deliveryLabel: string;
  subtotalCents: number;
  shippingCents: number;
  discountCode?: string;
  discountCents?: number;
}

export interface DeliveryMethodOption {
  id: DeliveryMethodId;
  label: string;
  description: string;
  baseCents: number;
}

export const DELIVERY_METHODS: Record<DeliveryMethodId, DeliveryMethodOption> = {
  standard: {
    id: 'standard',
    label: 'Standard Tracked Courier (2-3 days)',
    description: 'Free on orders over €100, otherwise €4.99',
    baseCents: 499,
  },
  express: {
    id: 'express',
    label: 'Express Priority Air (Next day)',
    description: 'Guaranteed next business day dispatch across EU',
    baseCents: 1299,
  },
};

/**
 * Computes delivery cost in integer euro cents based on server subtotal and method.
 */
export function calculateShippingCents(
  subtotalCents: number,
  method: DeliveryMethodId
): number {
  if (method === 'express') {
    return DELIVERY_METHODS.express.baseCents;
  }
  return subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS
    ? 0
    : DELIVERY_METHODS.standard.baseCents;
}

export function getDeliveryMethodOption(method: DeliveryMethodId): DeliveryMethodOption {
  return DELIVERY_METHODS[method];
}
