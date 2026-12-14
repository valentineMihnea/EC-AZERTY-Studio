import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { normalizePromoCode } from '@/lib/discounts';
import {
  AdminDiscountCreateSchema,
  assertSameOrigin,
  parseWithSchema,
} from '@/lib/validation';

export async function GET() {
  try {
    await requireAdmin();

    const discounts = await prisma.discountCode.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ discounts }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to fetch discount codes');
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const body = await parseJsonBody(request);
    const input = parseWithSchema(AdminDiscountCreateSchema, body);

    const code = normalizePromoCode(input.code);
    let expiresAt: Date | null = null;
    if (input.expiresAt) {
      const parsedDate = new Date(input.expiresAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new HttpError('Invalid expiration date', 400);
      }
      expiresAt = parsedDate;
    }

    const created = await prisma.discountCode.create({
      data: {
        code,
        discountPercent: input.discountType === 'percent' ? input.value : null,
        discountCents: input.discountType === 'fixed' ? input.value : null,
        maxUses: input.maxUses,
        expiresAt,
        isActive: input.isActive ?? true,
      },
    });

    return NextResponse.json({ discount: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create discount code');
  }
}
