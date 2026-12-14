import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { HttpError } from '@/lib/api-helpers';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const PRIMARY_UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');
const FALLBACK_UPLOAD_DIR = path.join(os.tmpdir(), 'azerty-studio-uploads');

export function isSafeUploadFilename(filename: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(filename) && !filename.includes('..');
}

export function getMimeTypeForFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return EXT_TO_MIME[ext] ?? 'application/octet-stream';
}

export async function saveUploadedImage(file: File): Promise<{
  filename: string;
  url: string;
  size: number;
  contentType: string;
}> {
  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    throw new HttpError(
      'Unsupported image format. Allowed types: PNG, JPG, WebP, GIF.',
      400
    );
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new HttpError(
      'Image file size must be between 1 byte and 5 MB.',
      400
    );
  }

  const filename = `${crypto.randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  for (const dir of [PRIMARY_UPLOAD_DIR, FALLBACK_UPLOAD_DIR]) {
    try {
      await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
      await fs.writeFile(
        /*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, filename),
        buffer
      );
      return {
        filename,
        url: `/api/uploads/${filename}`,
        size: file.size,
        contentType: file.type,
      };
    } catch {
      // Fall back to OS temp dir if public/uploads is read-only
    }
  }

  throw new HttpError('Failed to persist uploaded image on server', 500);
}

export async function readUploadedImage(filename: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (!isSafeUploadFilename(filename)) {
    return null;
  }

  for (const dir of [PRIMARY_UPLOAD_DIR, FALLBACK_UPLOAD_DIR]) {
    try {
      const buffer = await fs.readFile(
        /*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, filename)
      );
      return {
        buffer,
        contentType: getMimeTypeForFilename(filename),
      };
    } catch {
      // Try next directory
    }
  }

  return null;
}
