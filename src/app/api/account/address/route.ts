import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import {
  assertSameOrigin,
  parseWithSchema,
  ShippingAddressSchema,
} from '@/lib/validation';
import type { ShippingAddressDTO } from '@/lib/shipping';

function parseStoredAddress(raw: unknown): ShippingAddressDTO | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const result = ShippingAddressSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export async function GET() {
  try {
    const user = await requireAuth();

    const record = await prisma.user.findUnique({
      where: { id: user.id },
      select: { shippingAddress: true },
    });

    return NextResponse.json(
      { shippingAddress: parseStoredAddress(record?.shippingAddress) },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to load saved delivery address');
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuth();
    const body = await parseJsonBody(request);
    const shippingAddress = parseWithSchema(ShippingAddressSchema, body);

    await prisma.user.update({
      where: { id: user.id },
      data: { shippingAddress },
    });

    return NextResponse.json({ shippingAddress }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to save delivery address');
  }
}
