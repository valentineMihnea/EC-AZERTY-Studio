import { NextRequest, NextResponse } from 'next/server';
import { readUploadedImage } from '@/lib/uploads';
import { rethrowIfNextInternalError } from '@/lib/api-helpers';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const file = await readUploadedImage(filename);

    if (!file) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    rethrowIfNextInternalError(error);
    return NextResponse.json({ error: 'Failed to read uploaded image' }, { status: 500 });
  }
}
