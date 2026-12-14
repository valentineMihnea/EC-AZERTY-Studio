import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/api-helpers';
import { toOrderHistoryDTO } from '@/lib/orders';

export async function GET() {
  try {
    const user = await requireAuth();

    const orders = await prisma.order.findMany({
      where: { userId: user.id },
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
    return handleApiError(error, 'Failed to fetch order history');
  }
}
