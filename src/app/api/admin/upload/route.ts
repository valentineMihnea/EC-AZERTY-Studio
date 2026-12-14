import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { handleApiError, HttpError } from '@/lib/api-helpers';
import { saveUploadedImage } from '@/lib/uploads';

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      throw new HttpError('Missing image file in "file" form field', 400);
    }

    const uploaded = await saveUploadedImage(file);
    return NextResponse.json(uploaded, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to upload image');
  }
}
