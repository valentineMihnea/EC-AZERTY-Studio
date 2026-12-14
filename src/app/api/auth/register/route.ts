import { NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import prisma from '@/lib/prisma';
import { hashPassword, validateRegisterInput } from '@/lib/auth';
import {
  CART_SESSION_COOKIE_NAME,
  extractCartSessionIdFromRequest,
  mergeGuestCartToUser,
} from '@/lib/cart';
import { assertSameOrigin } from '@/lib/validation';
import { HttpError } from '@/lib/api-helpers';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json().catch(() => ({}));
    const validation = validateRegisterInput(body);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const email = (body.email as string).trim().toLowerCase();
    const password = body.password as string;
    const name = typeof body.name === 'string' && body.name.trim().length > 0 ? body.name.trim() : null;

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email address already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: Role.CUSTOMER,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    const guestSessionId = extractCartSessionIdFromRequest(request);
    if (guestSessionId) {
      await mergeGuestCartToUser(guestSessionId, user.id);
    }

    const response = NextResponse.json({ user }, { status: 201 });
    if (guestSessionId) {
      response.cookies.set(CART_SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
    }

    return response;
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
