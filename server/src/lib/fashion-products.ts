import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";

type ProductGroupWithRelations = Prisma.ProductGroupGetPayload<{
  include: {
    brand: true;
    variants: {
      include: {
        offers: true;
      };
    };
  };
}>;

type BrandForApi = {
  id: string;
  seedId: string;
  slug: string;
  name: string;
  brandType: string;
  categoryFocus: string;
  priceTier: string;
  primaryRegion: string;
  officialSite: string | null;
  domain: string | null;
  priority: string;
  routeStrategy: string;
  verificationStatus: string;
  _count?: {
    productGroups: number;
  };
  feedSources?: unknown[];
  routeChecks?: unknown[];
};

export type FashionSort = "recommended" | "newest" | "price_low" | "price_high";
export type ProductAvailability = "in_stock" | "low_stock" | "out_of_stock";

export interface FashionProductFilters {
  q?: string;
  brand?: string;
  category?: string;
  priceMin?: number;
  priceMax?: number;
  size?: string;
  color?: string;
  availability?: ProductAvailability;
  sort?: FashionSort;
  cursor?: string;
  limit?: number;
  includeOutOfStock?: boolean;
}

export interface ZoeProductCard {
  id: string;
  brandId: string;
  name: string;
  category: string;
  subcategory: string;
  price: number;
  salePrice?: number;
  currency: "USD";
  images: string[];
  colors: string[];
  sizes: string[];
  material: string;
  gender: "women" | "men" | "unisex";
  styleTags: string[];
  description: string;
  recommendedBecause: string;
  popularity: number;
  freshness: number;
  saved: boolean;
  offer: {
    id: string;
    retailer: string;
    productUrl: string;
    affiliateUrl?: string;
    availability: ProductAvailability;
  };
}

export async function searchFashionProducts(
  prisma: PrismaClient,
  filters: FashionProductFilters,
) {
  const limit = Math.min(Math.max(filters.limit ?? 40, 1), 40);
  const where = buildProductWhere(filters);

  const rows = await prisma.productGroup.findMany({
    where,
    include: {
      brand: true,
      variants: {
        include: {
          offers: true,
        },
      },
    },
    orderBy: orderByForSort(filters.sort),
    take: limit + 1,
    ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
  });

  const cards = sortCards(
    rows
      .slice(0, limit)
      .map(toZoeProductCard)
      .filter((product): product is ZoeProductCard => Boolean(product)),
    filters.sort,
  );

  return {
    products: cards,
    nextCursor: rows.length > limit ? rows[limit]?.id ?? null : null,
  };
}

export async function fetchFashionProduct(prisma: PrismaClient, id: string) {
  const row = await prisma.productGroup.findFirst({
    where: {
      id,
      status: "published",
    },
    include: {
      brand: true,
      variants: {
        include: {
          offers: true,
        },
      },
    },
  });

  return row ? toZoeProductCard(row) : null;
}

export function brandToApiBrand(brand: BrandForApi) {
  return {
    id: brand.id,
    seedId: brand.seedId,
    slug: brand.slug,
    name: brand.name,
    description: `${brand.name} is routed in Zoe for ${formatEnumLabel(
      brand.categoryFocus,
    ).toLowerCase()} with ${formatEnumLabel(brand.priceTier).toLowerCase()} coverage.`,
    origin: formatEnumLabel(brand.primaryRegion),
    logoUrl: brand.domain
      ? `https://logo.clearbit.com/${brand.domain}`
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(
          brand.name,
        )}&background=F6F0ED&color=55343B`,
    websiteUrl: brand.officialSite ?? "",
    tags: [
      formatBrandType(brand.brandType),
      formatEnumLabel(brand.categoryFocus),
      formatEnumLabel(brand.priceTier),
    ],
    popularity: priorityPopularity(brand.priority),
    brandType: brand.brandType,
    categoryFocus: brand.categoryFocus,
    priceTier: brand.priceTier,
    primaryRegion: brand.primaryRegion,
    domain: brand.domain ?? undefined,
    priority: brand.priority,
    routeStrategy: brand.routeStrategy,
    verificationStatus: brand.verificationStatus,
    productCount: brand._count?.productGroups ?? 0,
    feedSources: brand.feedSources,
    latestRouteCheck:
      brand.routeChecks ? brand.routeChecks[0] ?? null : undefined,
  };
}

export function normalizeSearchQuery(query: string | undefined) {
  return query?.trim().replace(/\s+/g, " ") || undefined;
}

function buildProductWhere(filters: FashionProductFilters): Prisma.ProductGroupWhereInput {
  const query = normalizeSearchQuery(filters.q);
  const includeOutOfStock =
    filters.includeOutOfStock || filters.availability === "out_of_stock";

  return {
    status: "published",
    ...(filters.brand
      ? {
          brand: {
            slug: filters.brand,
          },
        }
      : {}),
    ...(filters.category
      ? {
          categoryId: {
            equals: filters.category,
            mode: "insensitive",
          },
        }
      : {}),
    ...(query
      ? {
          OR: [
            { canonicalTitle: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
            { brand: { name: { contains: query, mode: "insensitive" } } },
          ],
        }
      : {}),
    variants: {
      some: {
        ...(filters.size
          ? {
              size: {
                equals: filters.size,
                mode: "insensitive",
              },
            }
          : {}),
        ...(filters.color
          ? {
              OR: [
                { colorName: { contains: filters.color, mode: "insensitive" } },
                {
                  normalizedColor: {
                    contains: filters.color,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
        offers: {
          some: {
            productUrl: { not: "" },
            price: {
              ...(filters.priceMin !== undefined ? { gte: filters.priceMin } : {}),
              ...(filters.priceMax !== undefined ? { lte: filters.priceMax } : {}),
            },
            ...(filters.availability
              ? { availability: filters.availability }
              : includeOutOfStock
                ? {}
                : { availability: { not: "out_of_stock" } }),
          },
        },
      },
    },
  };
}

function orderByForSort(sort: FashionSort | undefined): Prisma.ProductGroupOrderByWithRelationInput[] {
  if (sort === "newest") return [{ lastSeenAt: "desc" }, { id: "desc" }];
  return [{ lastSeenAt: "desc" }, { id: "desc" }];
}

function sortCards(cards: ZoeProductCard[], sort: FashionSort | undefined) {
  if (sort === "price_low") {
    return cards.sort((a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price));
  }
  if (sort === "price_high") {
    return cards.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price));
  }
  if (sort === "recommended") {
    return cards.sort(
      (a, b) => b.popularity + b.freshness - (a.popularity + a.freshness),
    );
  }
  return cards;
}

function toZoeProductCard(row: ProductGroupWithRelations): ZoeProductCard | null {
  const variants = row.variants;
  const offers = variants.flatMap((variant) => variant.offers);
  const eligibleOffers = offers.filter(
    (offer) =>
      offer.productUrl &&
      offer.currency === "USD" &&
      offer.price !== null &&
      offer.availability !== "out_of_stock",
  );
  const bestOffer = eligibleOffers[0] ?? offers.find((offer) => offer.productUrl);
  if (!bestOffer || bestOffer.price === null) return null;

  const images = unique(
    [
      row.imagePrimaryUrl,
      ...variants.map((variant) => variant.imageUrl),
    ].filter((item): item is string => Boolean(item)),
  );
  if (images.length === 0) return null;

  const colors = unique(
    variants
      .map((variant) => variant.colorName ?? variant.normalizedColor)
      .filter((item): item is string => Boolean(item)),
  );
  const sizes = unique(
    variants
      .map((variant) => variant.size)
      .filter((item): item is string => Boolean(item)),
  );
  const freshness = scoreFreshness(row.lastSeenAt);

  return {
    id: row.id,
    brandId: row.brandId,
    name: row.canonicalTitle,
    category: row.categoryId ?? "Fashion",
    subcategory: row.categoryId ?? "New arrivals",
    price: Number(bestOffer.price),
    salePrice: bestOffer.salePrice === null ? undefined : Number(bestOffer.salePrice),
    currency: "USD",
    images,
    colors: colors.length > 0 ? colors : ["One color"],
    sizes: sizes.length > 0 ? sizes : ["One size"],
    material: row.materialSummary ?? "Material pending",
    gender: normalizeGender(row.gender),
    styleTags: [
      formatEnumLabel(row.brand.categoryFocus),
      formatEnumLabel(row.brand.priceTier),
      row.brand.name,
    ],
    description: row.description ?? `${row.canonicalTitle} from ${row.brand.name}.`,
    recommendedBecause: `${row.brand.name} newest routed catalog item`,
    popularity: priorityPopularity(row.brand.priority),
    freshness,
    saved: false,
    offer: {
      id: bestOffer.id,
      retailer: row.brand.name,
      productUrl: bestOffer.productUrl,
      affiliateUrl: bestOffer.affiliateUrl ?? undefined,
      availability: normalizeAvailability(bestOffer.availability),
    },
  };
}

function normalizeGender(value: string | null): "women" | "men" | "unisex" {
  if (value === "women" || value === "men") return value;
  return "unisex";
}

function normalizeAvailability(value: string): ProductAvailability {
  if (value === "low_stock" || value === "out_of_stock") return value;
  return "in_stock";
}

function scoreFreshness(lastSeenAt: Date) {
  const ageMs = Date.now() - lastSeenAt.getTime();
  const ageDays = Math.max(ageMs / 86_400_000, 0);
  return Math.max(40, Math.round(100 - ageDays * 3));
}

function priorityPopularity(priority: string) {
  if (priority === "P0") return 82;
  if (priority === "P1") return 70;
  if (priority === "P2") return 58;
  return 46;
}

function formatBrandType(value: string) {
  if (value === "retailer_marketplace") return "Retailer marketplace";
  if (value === "brand_or_retailer") return "Brand or retailer";
  return formatEnumLabel(value);
}

function formatEnumLabel(value: string) {
  if (!value) return "Fashion";
  return value
    .split(/[_-]+/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function unique<T>(items: T[]) {
  return [...new Set(items)];
}
