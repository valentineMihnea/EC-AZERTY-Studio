import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import {
  AdminDiscountToggleSchema,
  assertSameOrigin,
  parseWithSchema,
} from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const { isActive } = parseWithSchema(AdminDiscountToggleSchema, body);

    const updated = await prisma.discountCode.update({
      where: { id },
      data: { isActive },
    });

    return NextResponse.json({ discount: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to update discount code');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;

    await prisma.discountCode.delete({ where: { id } });
    return NextResponse.json({ success: true, id }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to delete discount code');
  }
}
