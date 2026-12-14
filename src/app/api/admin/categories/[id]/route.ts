import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { parseCategoryPayload } from '@/lib/admin-validation';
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
    const input = parseCategoryPayload(body, { partial: true });

    const updated = await prisma.category.update({
      where: { id },
      data: input,
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json(
      {
        category: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          description: updated.description,
          imageUrl: updated.imageUrl,
          productCount: updated._count.products,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to update category');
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

    const productCount = await prisma.product.count({
      where: { categoryId: id },
    });

    if (productCount > 0) {
      throw new HttpError(
        `Cannot delete category while ${productCount} product(s) are still assigned to it.`,
        409
      );
    }

    await prisma.category.delete({ where: { id } });

    return NextResponse.json({ success: true, id }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to delete category');
  }
}
