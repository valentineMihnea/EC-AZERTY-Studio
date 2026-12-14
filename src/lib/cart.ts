import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isFreeShipping } from '@/lib/catalog';
import { HttpError, rethrowIfNextInternalError } from '@/lib/api-helpers';

export const CART_SESSION_COOKIE_NAME = 'azerty_cart_session';
export const CART_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface CartItemDTO {
  id: string;
  productId: string;
  slug: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
  image: string | null;
}

export interface CartDTO {
  items: CartItemDTO[];
  itemCount: number;
  subtotalCents: number;
  freeShippingEligible: boolean;
}

export interface CartIdentity {
  userId: string | null;
  sessionId: string | null;
}

export function extractCartSessionIdFromRequest(request?: Request): string | null {
  if (!request) return null;
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === CART_SESSION_COOKIE_NAME) {
      const rawValue = part.slice(eqIndex + 1).trim();
      if (!rawValue) return null;
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

export async function getCartIdentity(request?: Request): Promise<CartIdentity> {
  const user = await getCurrentUser();
  if (user) {
    return { userId: user.id, sessionId: null };
  }

  const fromHeader = extractCartSessionIdFromRequest(request);
  if (fromHeader) {
    return { userId: null, sessionId: fromHeader };
  }

  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore?.get(CART_SESSION_COOKIE_NAME)?.value ?? null;
    return { userId: null, sessionId: sessionId || null };
  } catch (error) {
    rethrowIfNextInternalError(error);
    return { userId: null, sessionId: null };
  }
}

export function emptyCartDTO(): CartDTO {
  return {
    items: [],
    itemCount: 0,
    subtotalCents: 0,
    freeShippingEligible: false,
  };
}

export async function getCartDTO(identity: CartIdentity): Promise<CartDTO> {
  if (!identity.userId && !identity.sessionId) {
    return emptyCartDTO();
  }

  const where = identity.userId
    ? { userId: identity.userId }
    : { sessionId: identity.sessionId! };

  const records = await prisma.cartItem.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          price: true,
          stock: true,
          images: true,
        },
      },
    },
  });

  const items: CartItemDTO[] = records.map((record) => ({
    id: record.id,
    productId: record.product.id,
    slug: record.product.slug,
    name: record.product.name,
    price: record.product.price,
    quantity: record.quantity,
    stock: record.product.stock,
    image: record.product.images[0] ?? null,
  }));

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalCents = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return {
    items,
    itemCount,
    subtotalCents,
    freeShippingEligible: isFreeShipping(subtotalCents),
  };
}

export async function addCartItem(
  identity: CartIdentity,
  productId: string,
  quantity: number
): Promise<CartDTO> {
  if (!identity.userId && !identity.sessionId) {
    throw new HttpError('Unable to initialize shopping cart session', 400);
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, name: true, stock: true },
  });

  if (!product) {
    throw new HttpError('Product not found', 404);
  }

  if (product.stock <= 0) {
    throw new HttpError(`${product.name} is currently out of stock`, 400);
  }

  const existing = await prisma.cartItem.findFirst({
    where: identity.userId
      ? { userId: identity.userId, productId }
      : { sessionId: identity.sessionId!, productId },
  });

  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  if (nextQuantity > product.stock) {
    throw new HttpError(
      `Only ${product.stock} unit(s) of ${product.name} available in stock`,
      400
    );
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQuantity },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        userId: identity.userId,
        sessionId: identity.userId ? null : identity.sessionId,
        productId,
        quantity: nextQuantity,
      },
    });
  }

  return getCartDTO(identity);
}

export async function updateCartItemQuantity(
  identity: CartIdentity,
  cartItemId: string,
  quantity: number
): Promise<CartDTO> {
  if (!identity.userId && !identity.sessionId) {
    throw new HttpError('Cart item not found', 404);
  }

  const existing = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    include: {
      product: {
        select: { name: true, stock: true },
      },
    },
  });

  const isOwned =
    existing &&
    ((identity.userId && existing.userId === identity.userId) ||
      (!identity.userId && identity.sessionId && existing.sessionId === identity.sessionId));

  if (!existing || !isOwned) {
    throw new HttpError('Cart item not found', 404);
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: cartItemId } });
    return getCartDTO(identity);
  }

  if (quantity > existing.product.stock) {
    throw new HttpError(
      `Only ${existing.product.stock} unit(s) of ${existing.product.name} available in stock`,
      400
    );
  }

  await prisma.cartItem.update({
    where: { id: cartItemId },
    data: { quantity },
  });

  return getCartDTO(identity);
}

export async function removeCartItem(
  identity: CartIdentity,
  cartItemId: string
): Promise<CartDTO> {
  if (!identity.userId && !identity.sessionId) {
    throw new HttpError('Cart item not found', 404);
  }

  const existing = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    select: { id: true, userId: true, sessionId: true },
  });

  const isOwned =
    existing &&
    ((identity.userId && existing.userId === identity.userId) ||
      (!identity.userId && identity.sessionId && existing.sessionId === identity.sessionId));

  if (!existing || !isOwned) {
    throw new HttpError('Cart item not found', 404);
  }

  await prisma.cartItem.delete({ where: { id: cartItemId } });
  return getCartDTO(identity);
}

/**
 * Merges guest session cart items into an authenticated user's persistent DB cart,
 * capping merged quantities to available product stock.
 */
export async function mergeGuestCartToUser(
  sessionId: string,
  userId: string
): Promise<void> {
  if (!sessionId || !userId) return;

  await prisma.$transaction(async (tx) => {
    const guestItems = await tx.cartItem.findMany({
      where: { sessionId },
      include: {
        product: {
          select: { id: true, stock: true },
        },
      },
    });

    if (guestItems.length === 0) {
      return;
    }

    const userItems = await tx.cartItem.findMany({
      where: { userId },
    });

    const userItemByProductId = new Map(
      userItems.map((item) => [item.productId, item])
    );

    for (const guestItem of guestItems) {
      const availableStock = guestItem.product.stock;
      if (availableStock <= 0) {
        continue;
      }

      const existingUserItem = userItemByProductId.get(guestItem.productId);
      if (existingUserItem) {
        const mergedQuantity = Math.min(
          availableStock,
          existingUserItem.quantity + guestItem.quantity
        );
        await tx.cartItem.update({
          where: { id: existingUserItem.id },
          data: { quantity: mergedQuantity },
        });
      } else {
        await tx.cartItem.create({
          data: {
            userId,
            sessionId: null,
            productId: guestItem.productId,
            quantity: Math.min(availableStock, guestItem.quantity),
          },
        });
      }
    }

    await tx.cartItem.deleteMany({
      where: { sessionId },
    });
  });
}
