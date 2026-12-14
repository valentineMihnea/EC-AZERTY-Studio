import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { toCatalogProductDTO } from '@/lib/catalog';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { parseProductPayload } from '@/lib/admin-validation';
import { assertSameOrigin } from '@/lib/validation';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search')?.trim() || undefined;
    const categoryId = searchParams.get('categoryId')?.trim() || undefined;
    const lowStockOnly = searchParams.get('lowStockOnly') === 'true';

    const where: Prisma.ProductWhereInput = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categoryId && categoryId !== 'all') {
      where.categoryId = categoryId;
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    const filtered = lowStockOnly
      ? products.filter((item) => item.stock <= item.lowStockThreshold)
      : products;

    return NextResponse.json(
      { products: filtered.map(toCatalogProductDTO) },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to fetch admin products');
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const body = await parseJsonBody(request);
    const input = parseProductPayload(body, { partial: false });

    const category = await prisma.category.findUnique({
      where: { id: input.categoryId! },
      select: { id: true },
    });
    if (!category) {
      throw new HttpError('Selected category does not exist', 400);
    }

    const created = await prisma.product.create({
      data: {
        name: input.name!,
        slug: input.slug!,
        description: input.description!,
        price: input.price!,
        stock: input.stock!,
        lowStockThreshold: input.lowStockThreshold ?? 5,
        isFeatured: input.isFeatured ?? false,
        categoryId: input.categoryId!,
        images: input.images ?? [],
        specs: input.specs ?? {},
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    return NextResponse.json(
      { product: toCatalogProductDTO(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to create product');
  }
}
