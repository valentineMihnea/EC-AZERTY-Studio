import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import {
  getCartIdentity,
  removeCartItem,
  updateCartItemQuantity,
} from '@/lib/cart';
import {
  assertSameOrigin,
  parseWithSchema,
  UpdateCartItemSchema,
} from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const { quantity } = parseWithSchema(UpdateCartItemSchema, body);

    const identity = await getCartIdentity(request);
    const cart = await updateCartItemQuantity(identity, id, quantity);

    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to update cart item');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;

    const identity = await getCartIdentity(request);
    const cart = await removeCartItem(identity, id);

    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to remove item from cart');
  }
}
