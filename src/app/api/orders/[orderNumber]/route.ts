import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { handleApiError, HttpError } from '@/lib/api-helpers';
import { toOrderHistoryDTO } from '@/lib/orders';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const user = await requireAuth();
    const { orderNumber } = await context.params;

    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        userId: user.id,
      },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!order) {
      throw new HttpError('Order not found', 404);
    }

    return NextResponse.json({ order: toOrderHistoryDTO(order) }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to load order details');
  }
}
