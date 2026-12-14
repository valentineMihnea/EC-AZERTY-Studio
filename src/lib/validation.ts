import { z } from 'zod';
import { HttpError } from '@/lib/api-helpers';
import { formatZodError } from '@/lib/schemas';

export {
  ShippingAddressSchema,
  DeliveryMethodSchema,
  AddCartItemSchema,
  UpdateCartItemSchema,
  CheckoutRequestSchema,
  ValidatePromoSchema,
  AdminDiscountCreateSchema,
  AdminDiscountToggleSchema,
  formatZodError,
} from '@/lib/schemas';

export function parseWithSchema<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(formatZodError(result.error), 400);
  }
  return result.data;
}

/**
 * Enforces same-origin / CSRF protection on mutating cookie-authenticated requests.
 * Rejects cross-site Fetch metadata (`Sec-Fetch-Site: cross-site`) and mismatched
 * `Origin` or `Referer` headers when supplied by browsers.
 */
export function assertSameOrigin(request?: Request): void {
  if (!request) return;

  const method = request.method?.toUpperCase() || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return;
  }

  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite === 'cross-site') {
    throw new HttpError('Cross-site request blocked', 403);
  }

  const allowedOrigins = new Set<string>();
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto =
    request.headers.get('x-forwarded-proto') ||
    (host?.startsWith('localhost') || host?.startsWith('127.0.0.1') ? 'http' : 'https');

  if (host) {
    allowedOrigins.add(`http://${host}`);
    allowedOrigins.add(`https://${host}`);
    allowedOrigins.add(`${proto}://${host}`);
  }

  if (process.env.NEXTAUTH_URL) {
    try {
      allowedOrigins.add(new URL(process.env.NEXTAUTH_URL).origin);
    } catch {
      // Ignore malformed env URL
    }
  }

  try {
    allowedOrigins.add(new URL(request.url).origin);
  } catch {
    // Ignore non-absolute request URLs in test runners
  }

  const originHeader = request.headers.get('origin');
  if (originHeader) {
    try {
      const origin = new URL(originHeader).origin;
      if (allowedOrigins.size > 0 && !allowedOrigins.has(origin)) {
        throw new HttpError('Invalid request origin', 403);
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError('Invalid request origin', 403);
    }
    return;
  }

  const refererHeader = request.headers.get('referer');
  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (allowedOrigins.size > 0 && !allowedOrigins.has(refererOrigin)) {
        throw new HttpError('Invalid request referer', 403);
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError('Invalid request referer', 403);
    }
  }
}
