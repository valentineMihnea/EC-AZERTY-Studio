import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError } from '@/lib/api-helpers';
import { getAdminSalesStats, type StatsInterval } from '@/lib/admin-stats';

const VALID_INTERVALS = new Set<StatsInterval>(['7d', '30d', 'all']);

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const rawInterval = request.nextUrl.searchParams.get('interval')?.trim() || '30d';
    if (!VALID_INTERVALS.has(rawInterval as StatsInterval)) {
      throw new HttpError('Invalid interval parameter. Use 7d, 30d, or all.', 400);
    }

    const stats = await getAdminSalesStats(rawInterval as StatsInterval);
    return NextResponse.json(stats, { status: 200 });
  } catch (error) {
    return handleApiError(error, 'Failed to compute admin sales statistics');
  }
}
