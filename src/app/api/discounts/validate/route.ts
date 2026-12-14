import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { getCartDTO } from '@/lib/cart';
import { validateAndCalculateDiscount } from '@/lib/discounts';
import {
  assertSameOrigin,
  parseWithSchema,
  ValidatePromoSchema,
} from '@/lib/validation';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();
    const body = await parseJsonBody(request);
    const { code } = parseWithSchema(ValidatePromoSchema, body);

    const cart = await getCartDTO({ userId: user.id, sessionId: null });
    if (cart.items.length === 0) {
      throw new HttpError('Your shopping cart is empty', 400);
    }

    const discount = await validateAndCalculateDiscount(code, cart.subtotalCents);
    return NextResponse.json({ discount }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to validate promo code');
  }
}
