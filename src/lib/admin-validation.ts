import { Prisma } from '@prisma/client';
import { HttpError, slugify } from '@/lib/api-helpers';

export interface ProductWriteInput {
  name?: string;
  slug?: string;
  description?: string;
  price?: number;
  stock?: number;
  lowStockThreshold?: number;
  isFeatured?: boolean;
  categoryId?: string;
  images?: string[];
  specs?: Prisma.InputJsonValue;
}

export interface CategoryWriteInput {
  name?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
}

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(`${field} must be a non-empty string`, 400);
  }
  return value.trim();
}

function assertNonNegativeInt(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new HttpError(`${field} must be a non-negative integer`, 400);
  }
  return value;
}

function parseImagesArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new HttpError('images must be an array of URLs or upload paths', 400);
  }
  const cleaned = value
    .map((item) => {
      if (typeof item !== 'string') {
        throw new HttpError('Each image entry must be a string', 400);
      }
      return item.trim();
    })
    .filter((item) => item.length > 0);

  return cleaned;
}

function parseSpecsObject(value: unknown): Prisma.InputJsonValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError('specs must be a key/value JSON object', 400);
  }
  return value as Prisma.InputJsonValue;
}

export function parseProductPayload(
  body: Record<string, unknown>,
  options: { partial: boolean }
): ProductWriteInput {
  const input: ProductWriteInput = {};

  if (!options.partial || body.name !== undefined) {
    input.name = assertNonEmptyString(body.name, 'name');
  }

  if (body.slug !== undefined) {
    const rawSlug = assertNonEmptyString(body.slug, 'slug');
    const normalized = slugify(rawSlug);
    if (!normalized) {
      throw new HttpError('slug must contain alphanumeric characters', 400);
    }
    input.slug = normalized;
  } else if (!options.partial && input.name) {
    const generated = slugify(input.name);
    if (!generated) {
      throw new HttpError('Could not generate valid slug from name', 400);
    }
    input.slug = generated;
  }

  if (!options.partial || body.description !== undefined) {
    input.description = assertNonEmptyString(body.description, 'description');
  }

  if (!options.partial || body.price !== undefined) {
    input.price = assertNonNegativeInt(body.price, 'price');
  }

  if (!options.partial || body.stock !== undefined) {
    input.stock = assertNonNegativeInt(body.stock, 'stock');
  }

  if (body.lowStockThreshold !== undefined) {
    input.lowStockThreshold = assertNonNegativeInt(
      body.lowStockThreshold,
      'lowStockThreshold'
    );
  } else if (!options.partial) {
    input.lowStockThreshold = 5;
  }

  if (body.isFeatured !== undefined) {
    if (typeof body.isFeatured !== 'boolean') {
      throw new HttpError('isFeatured must be a boolean', 400);
    }
    input.isFeatured = body.isFeatured;
  } else if (!options.partial) {
    input.isFeatured = false;
  }

  if (!options.partial || body.categoryId !== undefined) {
    input.categoryId = assertNonEmptyString(body.categoryId, 'categoryId');
  }

  if (body.images !== undefined) {
    input.images = parseImagesArray(body.images);
  } else if (!options.partial) {
    input.images = [];
  }

  if (body.specs !== undefined) {
    input.specs = parseSpecsObject(body.specs);
  } else if (!options.partial) {
    input.specs = {};
  }

  if (options.partial && Object.keys(input).length === 0) {
    throw new HttpError('At least one product field must be provided to update', 400);
  }

  return input;
}

export function parseCategoryPayload(
  body: Record<string, unknown>,
  options: { partial: boolean }
): CategoryWriteInput {
  const input: CategoryWriteInput = {};

  if (!options.partial || body.name !== undefined) {
    input.name = assertNonEmptyString(body.name, 'name');
  }

  if (body.slug !== undefined) {
    const rawSlug = assertNonEmptyString(body.slug, 'slug');
    const normalized = slugify(rawSlug);
    if (!normalized) {
      throw new HttpError('slug must contain alphanumeric characters', 400);
    }
    input.slug = normalized;
  } else if (!options.partial && input.name) {
    const generated = slugify(input.name);
    if (!generated) {
      throw new HttpError('Could not generate valid slug from name', 400);
    }
    input.slug = generated;
  }

  if (body.description !== undefined) {
    if (body.description === null || body.description === '') {
      input.description = null;
    } else {
      input.description = assertNonEmptyString(body.description, 'description');
    }
  }

  if (body.imageUrl !== undefined) {
    if (body.imageUrl === null || body.imageUrl === '') {
      input.imageUrl = null;
    } else {
      input.imageUrl = assertNonEmptyString(body.imageUrl, 'imageUrl');
    }
  }

  if (options.partial && Object.keys(input).length === 0) {
    throw new HttpError('At least one category field must be provided to update', 400);
  }

  return input;
}
