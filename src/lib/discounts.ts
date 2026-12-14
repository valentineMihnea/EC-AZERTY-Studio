import prisma from '@/lib/prisma';
import { HttpError } from '@/lib/api-helpers';
import { formatPrice } from '@/lib/catalog';

export interface ValidatedDiscountDTO {
  id: string;
  code: string;
  discountPercent: number | null;
  discountCents: number | null;
  discountAmountCents: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  label: string;
}

export function normalizePromoCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Validates a promo code against `discount_codes` on the server and computes
 * the exact euro-cent deduction for a given cart subtotal.
 */
export async function validateAndCalculateDiscount(
  rawCode: string,
  subtotalCents: number
): Promise<ValidatedDiscountDTO> {
  const code = normalizePromoCode(rawCode);
  if (!code) {
    throw new HttpError('Promo code is required', 400);
  }

  const record = await prisma.discountCode.findUnique({
    where: { code },
  });

  if (!record) {
    throw new HttpError(`Promo code "${code}" does not exist`, 400);
  }

  if (!record.isActive) {
    throw new HttpError(`Promo code "${code}" is currently inactive`, 400);
  }

  if (record.expiresAt && record.expiresAt <= new Date()) {
    throw new HttpError(`Promo code "${code}" has expired`, 400);
  }

  if (record.usedCount >= record.maxUses) {
    throw new HttpError(`Promo code "${code}" has reached its usage limit`, 400);
  }

  if (subtotalCents <= 0) {
    throw new HttpError('Cannot apply a discount code to an empty cart', 400);
  }

  let rawDiscountCents = 0;
  let label = code;

  if (record.discountPercent && record.discountPercent > 0) {
    rawDiscountCents = Math.round((subtotalCents * record.discountPercent) / 100);
    label = `${code} (${record.discountPercent}% off)`;
  } else if (record.discountCents && record.discountCents > 0) {
    rawDiscountCents = record.discountCents;
    label = `${code} (${formatPrice(record.discountCents)} off)`;
  } else {
    throw new HttpError(`Promo code "${code}" has no discount value configured`, 400);
  }

  // Keep at least €0.50 payable on subtotal so Stripe Checkout never rejects `amount_too_small`
  const maxDeductible = Math.max(0, subtotalCents - 50);
  const discountAmountCents = Math.min(rawDiscountCents, maxDeductible);

  if (discountAmountCents <= 0) {
    throw new HttpError(
      'Cart subtotal is too low to apply this discount code',
      400
    );
  }

  return {
    id: record.id,
    code: record.code,
    discountPercent: record.discountPercent,
    discountCents: record.discountCents,
    discountAmountCents,
    maxUses: record.maxUses,
    usedCount: record.usedCount,
    expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
    label,
  };
}
