import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import {
  addCartItem,
  CART_COOKIE_MAX_AGE_SECONDS,
  CART_SESSION_COOKIE_NAME,
  getCartDTO,
  getCartIdentity,
} from '@/lib/cart';
import {
  AddCartItemSchema,
  assertSameOrigin,
  parseWithSchema,
} from '@/lib/validation';

export async function GET(request: Request) {
  try {
    const identity = await getCartIdentity(request);
    const cart = await getCartDTO(identity);
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to fetch shopping cart');
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await parseJsonBody(request);
    const { productId, quantity } = parseWithSchema(AddCartItemSchema, body);

    const identity = await getCartIdentity(request);
    let createdGuestSessionId: string | null = null;

    if (!identity.userId && !identity.sessionId) {
      createdGuestSessionId = crypto.randomUUID();
      identity.sessionId = createdGuestSessionId;
    }

    const cart = await addCartItem(identity, productId, quantity);
    const response = NextResponse.json(cart, { status: 200 });

    if (createdGuestSessionId) {
      response.cookies.set(CART_SESSION_COOKIE_NAME, createdGuestSessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: CART_COOKIE_MAX_AGE_SECONDS,
      });
    }

    return response;
  } catch (error) {
    return handleApiError(error, 'Failed to add item to shopping cart');
  }
}
