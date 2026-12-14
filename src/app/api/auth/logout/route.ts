import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/auth';
import { assertSameOrigin } from '@/lib/validation';
import { HttpError } from '@/lib/api-helpers';

export async function POST(request?: Request) {
  try {
    assertSameOrigin(request);
    const response = NextResponse.json({ message: 'Logged out successfully' }, { status: 200 });

    response.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    console.error('Logout error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
