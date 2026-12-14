import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { toCatalogProductDTO } from '@/lib/catalog';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { parseProductPayload } from '@/lib/admin-validation';
import { assertSameOrigin } from '@/lib/validation';

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const input = parseProductPayload(body, { partial: true });

    if (input.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new HttpError('Selected category does not exist', 400);
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: input,
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    return NextResponse.json(
      { product: toCatalogProductDTO(updated) },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to update product');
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

    const orderRefs = await prisma.orderItem.count({
      where: { productId: id },
    });

    if (orderRefs > 0) {
      throw new HttpError(
        'Cannot delete a product that appears in existing orders. Set stock to 0 instead.',
        409
      );
    }

    await prisma.product.delete({ where: { id } });

    return NextResponse.json({ success: true, id }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to delete product');
  }
}
