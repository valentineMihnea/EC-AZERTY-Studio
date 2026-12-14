import { NextRequest, NextResponse } from 'next/server';
import { OrderStatus } from '@prisma/client';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError, parseJsonBody } from '@/lib/api-helpers';
import { toOrderHistoryDTO, transitionOrderStatusWithStock } from '@/lib/orders';
import { sendOrderShippedEmail } from '@/lib/email';
import { assertSameOrigin } from '@/lib/validation';

const VALID_STATUSES = new Set<string>(Object.values(OrderStatus));

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    const body = await parseJsonBody(request);

    if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
      throw new HttpError('Valid status is required', 400);
    }

    const updated = await transitionOrderStatusWithStock(
      id,
      body.status as OrderStatus
    );

    const orderDto = toOrderHistoryDTO(updated);

    if (updated.status === OrderStatus.SHIPPED) {
      try {
        await sendOrderShippedEmail(orderDto);
      } catch (emailError) {
        console.error('Failed to send order shipped email:', emailError);
      }
    }

    return NextResponse.json({ order: orderDto }, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to update order status');
  }
}
