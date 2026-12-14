import { Category, OrderStatus, Product } from '@prisma/client';
import prisma from '@/lib/prisma';
import { CatalogProductDTO, toCatalogProductDTO } from '@/lib/catalog';

export type ProductWithCategory = Product & {
  category: Pick<Category, 'id' | 'name' | 'slug'>;
};

export interface ProductRecommendationsResult {
  similarProducts: CatalogProductDTO[];
  frequentlyBoughtTogether: CatalogProductDTO[];
}

const COMPLEMENTARY_CATEGORY_WEIGHTS: Record<string, Record<string, number>> = {
  keyboards: { keycaps: 45, switches: 40, accessories: 35, cases: 15 },
  cases: { switches: 45, keycaps: 40, accessories: 30, keyboards: 10 },
  keycaps: { switches: 40, keyboards: 35, accessories: 30, cases: 25 },
  switches: { keycaps: 40, cases: 35, accessories: 35, keyboards: 20 },
  accessories: { keyboards: 40, switches: 35, keycaps: 30, cases: 25 },
};

const PRIORITY_SPEC_KEYS = [
  'layout',
  'mount',
  'profile',
  'type',
  'pins',
  'material',
  'connectivity',
  'compatibility',
];

function extractNormalizedSpecs(rawSpecs: unknown): Record<string, string> {
  if (!rawSpecs || typeof rawSpecs !== 'object' || Array.isArray(rawSpecs)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawSpecs)) {
    if (value !== undefined && value !== null) {
      result[key.toLowerCase()] = String(value).trim().toLowerCase();
    }
  }
  return result;
}

function extractCompatibilityTokens(
  product: Pick<Product, 'name' | 'specs'>
): Set<string> {
  const tokens = new Set<string>();
  const specs = extractNormalizedSpecs(product.specs);
  const text = `${product.name.toLowerCase()} ${Object.values(specs).join(' ')}`;

  const patterns = ['60%', '65%', '68%', '75%', 'tkl', '100%', '5-pin', '3-pin', 'gasket', 'cherry', 'pbt', 'linear', 'tactile', 'clicky', 'usb-c'];
  for (const token of patterns) {
    if (text.includes(token)) {
      tokens.add(token);
    }
  }
  return tokens;
}

/**
 * Pure scoring function for "Similar Products" based on category, spec attributes
 * (switch pin layout, case mount, layout, profile), price proximity, and stock.
 */
export function rankSimilarProducts(
  target: ProductWithCategory,
  candidates: ProductWithCategory[],
  limit = 3
): CatalogProductDTO[] {
  const targetSpecs = extractNormalizedSpecs(target.specs);
  const targetTokens = extractCompatibilityTokens(target);

  const scored = candidates
    .filter((candidate) => candidate.id !== target.id)
    .map((candidate) => {
      let score = 0;

      if (candidate.categoryId === target.categoryId) {
        score += 50;
      }

      const candidateSpecs = extractNormalizedSpecs(candidate.specs);
      for (const key of PRIORITY_SPEC_KEYS) {
        const a = targetSpecs[key];
        const b = candidateSpecs[key];
        if (a && b && (a === b || a.includes(b) || b.includes(a))) {
          score += 18;
        }
      }

      const candidateTokens = extractCompatibilityTokens(candidate);
      for (const token of targetTokens) {
        if (candidateTokens.has(token)) {
          score += 10;
        }
      }

      if (target.price > 0) {
        const priceRatioDiff = Math.abs(candidate.price - target.price) / target.price;
        if (priceRatioDiff <= 0.3) {
          score += 8;
        }
      }

      if (candidate.stock > 0) {
        score += 5;
      }
      if (candidate.isFeatured) {
        score += 2;
      }

      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.candidate.stock - a.candidate.stock);

  return scored.slice(0, limit).map(({ candidate }) => toCatalogProductDTO(candidate));
}

/**
 * Pure ranking function for "Frequently Bought Together":
 * prioritizes real co-purchase counts from confirmed orders, then fills remaining
 * slots using complementary category & hardware compatibility scoring.
 */
export function rankFrequentlyBoughtTogether(
  target: ProductWithCategory,
  candidates: ProductWithCategory[],
  coPurchaseCounts: Map<string, number>,
  limit = 3
): CatalogProductDTO[] {
  const targetTokens = extractCompatibilityTokens(target);
  const categoryWeights =
    COMPLEMENTARY_CATEGORY_WEIGHTS[target.category.slug] ?? {};

  const scored = candidates
    .filter((candidate) => candidate.id !== target.id)
    .map((candidate) => {
      const coPurchases = coPurchaseCounts.get(candidate.id) ?? 0;
      let score = coPurchases * 100;

      const complementWeight = categoryWeights[candidate.category.slug] ?? 0;
      score += complementWeight;

      if (candidate.categoryId !== target.categoryId) {
        const candidateTokens = extractCompatibilityTokens(candidate);
        for (const token of targetTokens) {
          if (candidateTokens.has(token)) {
            score += 12;
          }
        }
      }

      if (candidate.stock > 0) {
        score += 5;
      }
      if (candidate.isFeatured) {
        score += 2;
      }

      return { candidate, score, coPurchases };
    })
    .sort(
      (a, b) =>
        b.coPurchases - a.coPurchases ||
        b.score - a.score ||
        b.candidate.stock - a.candidate.stock
    );

  return scored.slice(0, limit).map(({ candidate }) => toCatalogProductDTO(candidate));
}

const PAID_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

/**
 * Queries DB catalog & confirmed order co-occurrences to compute algorithmic
 * "Similar Products" and "Frequently Bought Together" recommendations.
 */
export async function getProductRecommendations(
  target: ProductWithCategory,
  limit = 3
): Promise<ProductRecommendationsResult> {
  const [candidates, matchingOrders] = await Promise.all([
    prisma.product.findMany({
      where: { id: { not: target.id } },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
    prisma.order.findMany({
      where: {
        status: { in: PAID_ORDER_STATUSES },
        items: {
          some: { productId: target.id },
        },
      },
      select: {
        items: {
          select: { productId: true },
        },
      },
      take: 100,
    }),
  ]);

  const coPurchaseCounts = new Map<string, number>();
  for (const order of matchingOrders) {
    const seenInOrder = new Set<string>();
    for (const item of order.items) {
      if (item.productId !== target.id && !seenInOrder.has(item.productId)) {
        seenInOrder.add(item.productId);
        coPurchaseCounts.set(
          item.productId,
          (coPurchaseCounts.get(item.productId) ?? 0) + 1
        );
      }
    }
  }

  return {
    similarProducts: rankSimilarProducts(target, candidates, limit),
    frequentlyBoughtTogether: rankFrequentlyBoughtTogether(
      target,
      candidates,
      coPurchaseCounts,
      limit
    ),
  };
}
