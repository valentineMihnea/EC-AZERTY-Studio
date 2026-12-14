import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, parseJsonBody } from '@/lib/api-helpers';
import { parseCategoryPayload } from '@/lib/admin-validation';
import { assertSameOrigin } from '@/lib/validation';

export async function GET() {
  try {
    await requireAdmin();

    const categories = await prisma.category.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json(
      {
        categories: categories.map((cat) => ({
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          imageUrl: cat.imageUrl,
          productCount: cat._count.products,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to fetch categories');
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const body = await parseJsonBody(request);
    const input = parseCategoryPayload(body, { partial: false });

    const created = await prisma.category.create({
      data: {
        name: input.name!,
        slug: input.slug!,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          description: created.description,
          imageUrl: created.imageUrl,
          productCount: created._count.products,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to create category');
  }
}
