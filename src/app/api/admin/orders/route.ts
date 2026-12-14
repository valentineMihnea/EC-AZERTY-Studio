import { NextRequest, NextResponse } from 'next/server';
import { OrderStatus, Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError } from '@/lib/api-helpers';
import { toOrderHistoryDTO } from '@/lib/orders';

const VALID_STATUSES = new Set<string>(Object.values(OrderStatus));

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const statusParam = request.nextUrl.searchParams.get('status')?.trim().toUpperCase();
    const where: Prisma.OrderWhereInput = {};

    if (statusParam && statusParam !== 'ALL') {
      if (!VALID_STATUSES.has(statusParam)) {
        throw new HttpError(`Invalid order status filter: ${statusParam}`, 400);
      }
      where.status = statusParam as OrderStatus;
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return NextResponse.json(
      { orders: orders.map(toOrderHistoryDTO) },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, 'Failed to fetch admin orders');
  }
}
