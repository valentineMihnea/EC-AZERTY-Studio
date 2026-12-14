import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { SESSION_COOKIE_NAME } from '@/lib/auth';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import {
  addCartItem,
  CART_COOKIE_MAX_AGE_SECONDS,
  CART_SESSION_COOKIE_NAME,
  extractCartSessionIdFromRequest,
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
    let clearedStaleSession = false;

    if (!identity.userId && !identity.sessionId) {
      createdGuestSessionId = crypto.randomUUID();
      identity.sessionId = createdGuestSessionId;
    }

    let cart;
    try {
      cart = await addCartItem(identity, productId, quantity);
    } catch (err) {
      if (
        identity.userId &&
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2003'
      ) {
        // Stale JWT after database re-seed: fall back to guest cart & clear stale session cookie
        const fallbackSessionId =
          extractCartSessionIdFromRequest(request) || crypto.randomUUID();
        createdGuestSessionId = fallbackSessionId;
        clearedStaleSession = true;
        cart = await addCartItem(
          { userId: null, sessionId: fallbackSessionId },
          productId,
          quantity
        );
      } else {
        throw err;
      }
    }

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

    if (clearedStaleSession) {
      response.cookies.set(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
      response.headers.set('X-Session-Expired', '1');
    }

    return response;
  } catch (error) {
    return handleApiError(error, 'Failed to add item to shopping cart');
  }
}
