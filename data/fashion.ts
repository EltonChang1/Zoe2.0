import {
  fashionBrandRouteSeeds,
  type FashionBrandRouteSeed,
} from "./fashionBrandRoutes";

export type ProductAvailability = "in_stock" | "low_stock" | "out_of_stock";
export type FashionGender = "women" | "men" | "unisex";

export interface FashionBrand {
  id: string;
  seedId?: string;
  slug: string;
  name: string;
  description: string;
  origin: string;
  logoUrl: string;
  websiteUrl: string;
  tags: string[];
  popularity: number;
  brandType?: string;
  categoryFocus?: string;
  priceTier?: string;
  primaryRegion?: string;
  domain?: string;
  priority?: string;
  routeStrategy?: string;
  verificationStatus?: string;
  productCount?: number;
}

export interface FashionOffer {
  id: string;
  retailer: string;
  productUrl: string;
  affiliateUrl?: string;
  availability: ProductAvailability;
}

export interface FashionProduct {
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
  gender: FashionGender;
  styleTags: string[];
  description: string;
  recommendedBecause: string;
  popularity: number;
  freshness: number;
  saved: boolean;
  offer: FashionOffer;
}

export interface SavedCollection {
  id: string;
  title: string;
  description: string;
  productIds: string[];
}

const curatedFashionBrandOverrides: Array<
  Partial<FashionBrand> & Pick<FashionBrand, "slug">
> = [
  {
    id: "brand_cos",
    slug: "cos",
    name: "COS",
    description:
      "Modern wardrobe pieces with architectural lines, quiet colors, and polished everyday utility.",
    origin: "London",
    logoUrl: "https://logo.clearbit.com/cos.com",
    websiteUrl: "https://www.cos.com/",
    tags: ["minimal", "workwear", "elevated basics"],
    popularity: 91,
  },
  {
    id: "brand_aritzia",
    slug: "aritzia",
    name: "Aritzia",
    description:
      "Refined staples, tailoring, outerwear, and soft everyday pieces across house labels.",
    origin: "Vancouver",
    logoUrl: "https://logo.clearbit.com/aritzia.com",
    websiteUrl: "https://www.aritzia.com/",
    tags: ["office", "date night", "feminine"],
    popularity: 89,
  },
  {
    id: "brand_new_balance",
    slug: "new-balance",
    name: "New Balance",
    description:
      "Classic and technical sneakers that bridge running heritage, comfort, and streetwear.",
    origin: "Boston",
    logoUrl: "https://logo.clearbit.com/newbalance.com",
    websiteUrl: "https://www.newbalance.com/",
    tags: ["sneakers", "sporty", "streetwear"],
    popularity: 96,
  },
  {
    id: "brand_skims",
    slug: "skims",
    name: "Skims",
    description:
      "Body-first basics, soft layers, and fitted essentials designed around comfort and shape.",
    origin: "Los Angeles",
    logoUrl: "https://logo.clearbit.com/skims.com",
    websiteUrl: "https://skims.com/",
    tags: ["basics", "casual", "minimal"],
    popularity: 93,
  },
  {
    id: "brand_ganni",
    slug: "ganni",
    name: "Ganni",
    description:
      "Playful Copenhagen fashion with prints, color, relaxed tailoring, and statement accessories.",
    origin: "Copenhagen",
    logoUrl: "https://logo.clearbit.com/ganni.com",
    websiteUrl: "https://www.ganni.com/",
    tags: ["playful", "date night", "streetwear"],
    popularity: 84,
  },
  {
    id: "brand_uniqlo",
    slug: "uniqlo",
    name: "Uniqlo",
    description:
      "Accessible basics, knits, denim, technical layers, and simple pieces for repeat wear.",
    origin: "Tokyo",
    logoUrl: "https://logo.clearbit.com/uniqlo.com",
    websiteUrl: "https://www.uniqlo.com/",
    tags: ["affordable basics", "minimal", "casual"],
    popularity: 88,
  },
];

const curatedBrandBySlug = new Map(
  curatedFashionBrandOverrides.map((brand) => [brand.slug, brand]),
);

const seededFashionBrands = fashionBrandRouteSeeds.map((seed) => {
  const brand = buildBrandFromSeed(seed);
  const override = curatedBrandBySlug.get(seed.slug);

  return {
    ...brand,
    ...override,
    id: override?.id ?? brand.id,
    seedId: seed.seedId,
    slug: seed.slug,
    name: override?.name ?? seed.name,
    websiteUrl: override?.websiteUrl ?? seed.websiteUrl,
    domain: seed.domain,
  };
});

const seededBrandSlugs = new Set(seededFashionBrands.map((brand) => brand.slug));
const unseededCuratedBrands = curatedFashionBrandOverrides
  .filter((brand) => !seededBrandSlugs.has(brand.slug))
  .map((brand) => ({
    ...brand,
    id: brand.id ?? `brand_${brand.slug.replace(/-/g, "_")}`,
    slug: brand.slug,
    name: brand.name ?? titleFromSlug(brand.slug),
    description: brand.description ?? "A curated Zoe fashion source.",
    origin: brand.origin ?? "Global",
    logoUrl:
      brand.logoUrl ??
      `https://ui-avatars.com/api/?name=${encodeURIComponent(
        brand.name ?? titleFromSlug(brand.slug),
      )}&background=F6F0ED&color=55343B`,
    websiteUrl: brand.websiteUrl ?? "",
    tags: brand.tags ?? ["fashion"],
    popularity: brand.popularity ?? 50,
  }));

export const fashionBrands: FashionBrand[] = [
  ...seededFashionBrands,
  ...unseededCuratedBrands,
].sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name));

function buildBrandFromSeed(seed: FashionBrandRouteSeed): FashionBrand {
  const brandType = formatBrandType(seed.brandType);
  const category = formatEnumLabel(seed.categoryFocus);
  const priceTier = formatEnumLabel(seed.priceTier);

  return {
    id: seed.id,
    seedId: seed.seedId,
    slug: seed.slug,
    name: seed.name,
    description: `${seed.name} is routed in Zoe as ${articleFor(
      brandType,
    )} ${brandType.toLowerCase()} for ${category.toLowerCase()} with ${priceTier.toLowerCase()} coverage.`,
    origin: formatEnumLabel(seed.primaryRegion),
    logoUrl: seed.domain
      ? `https://logo.clearbit.com/${seed.domain}`
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(
          seed.name,
        )}&background=F6F0ED&color=55343B`,
    websiteUrl: seed.websiteUrl,
    tags: [category, priceTier, brandType],
    popularity: priorityPopularity(seed.priority),
    brandType: seed.brandType,
    categoryFocus: seed.categoryFocus,
    priceTier: seed.priceTier,
    primaryRegion: seed.primaryRegion,
    domain: seed.domain,
    priority: seed.priority,
    routeStrategy: seed.routeStrategy,
    verificationStatus: seed.verificationStatus,
  };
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

function articleFor(value: string) {
  return /^[aeiou]/i.test(value) ? "an" : "a";
}

function titleFromSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const fashionProducts: FashionProduct[] = [
  {
    id: "prod_cos_wool_coat",
    brandId: "brand_cos",
    name: "Relaxed Wool Coat",
    category: "Outerwear",
    subcategory: "Coats",
    price: 250,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Charcoal", "Oat", "Black"],
    sizes: ["XS", "S", "M", "L"],
    material: "Recycled wool blend",
    gender: "women",
    styleTags: ["minimal", "quiet luxury", "workwear"],
    description:
      "A clean longline coat with dropped shoulders and a soft brushed texture for cold-weather layering.",
    recommendedBecause: "Because you saved minimal outerwear",
    popularity: 94,
    freshness: 86,
    saved: true,
    offer: {
      id: "offer_cos_wool_coat",
      retailer: "COS",
      productUrl: "https://www.cos.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_aritzia_trouser",
    brandId: "brand_aritzia",
    name: "Effortless Wide-Leg Trouser",
    category: "Pants",
    subcategory: "Trousers",
    price: 148,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Black", "Crepe", "Deep taupe"],
    sizes: ["00", "0", "2", "4", "6", "8", "10"],
    material: "Japanese crepe",
    gender: "women",
    styleTags: ["office", "elevated basics", "minimal"],
    description:
      "High-rise pleated trousers with a fluid leg and clean front for work, dinner, and travel.",
    recommendedBecause: "Trending with workwear saves",
    popularity: 91,
    freshness: 72,
    saved: false,
    offer: {
      id: "offer_aritzia_trouser",
      retailer: "Aritzia",
      productUrl: "https://www.aritzia.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_nb_9060",
    brandId: "brand_new_balance",
    name: "9060 Sneaker",
    category: "Sneakers",
    subcategory: "Lifestyle sneakers",
    price: 150,
    salePrice: 128,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Sea salt", "Grey", "Moonrock"],
    sizes: ["6", "7", "8", "9", "10", "11", "12"],
    material: "Mesh, suede, rubber",
    gender: "unisex",
    styleTags: ["sneakers", "sporty", "streetwear"],
    description:
      "A sculptural everyday sneaker with layered materials, exaggerated cushioning, and retro running cues.",
    recommendedBecause: "Because you browse sneakers",
    popularity: 98,
    freshness: 77,
    saved: true,
    offer: {
      id: "offer_nb_9060",
      retailer: "New Balance",
      productUrl: "https://www.newbalance.com/",
      availability: "low_stock",
    },
  },
  {
    id: "prod_skims_tee",
    brandId: "brand_skims",
    name: "Fits Everybody Long Sleeve Tee",
    category: "Tops",
    subcategory: "Long sleeve tees",
    price: 58,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1554412933-514a83d2f3c8?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Onyx", "Bone", "Sienna", "Mineral"],
    sizes: ["XXS", "XS", "S", "M", "L", "XL"],
    material: "Stretch polyamide jersey",
    gender: "women",
    styleTags: ["casual", "basics", "minimal"],
    description:
      "A soft, close-fitting base layer with high stretch and a clean neckline for daily styling.",
    recommendedBecause: "Matches your elevated basics profile",
    popularity: 88,
    freshness: 81,
    saved: false,
    offer: {
      id: "offer_skims_tee",
      retailer: "Skims",
      productUrl: "https://skims.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_ganni_bag",
    brandId: "brand_ganni",
    name: "Bou Mini Shoulder Bag",
    category: "Bags",
    subcategory: "Shoulder bags",
    price: 395,
    salePrice: 276,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Butter yellow", "Black", "Red"],
    sizes: ["One size"],
    material: "Recycled leather blend",
    gender: "women",
    styleTags: ["date night", "playful", "statement"],
    description:
      "A compact shoulder bag with a curved body, braided handle detail, and enough room for essentials.",
    recommendedBecause: "A sale pick from playful accessories",
    popularity: 84,
    freshness: 93,
    saved: false,
    offer: {
      id: "offer_ganni_bag",
      retailer: "Ganni",
      productUrl: "https://www.ganni.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_uniqlo_denim",
    brandId: "brand_uniqlo",
    name: "Wide Straight Jeans",
    category: "Denim",
    subcategory: "Jeans",
    price: 49.9,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Blue", "Navy", "Black"],
    sizes: ["24", "25", "26", "27", "28", "29", "30", "31"],
    material: "Cotton denim with stretch",
    gender: "unisex",
    styleTags: ["affordable basics", "casual", "minimal"],
    description:
      "Easy straight-leg denim with a relaxed drape and simple five-pocket construction.",
    recommendedBecause: "Popular under $75",
    popularity: 87,
    freshness: 68,
    saved: true,
    offer: {
      id: "offer_uniqlo_denim",
      retailer: "Uniqlo",
      productUrl: "https://www.uniqlo.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_cos_knit",
    brandId: "brand_cos",
    name: "Merino Mock-Neck Sweater",
    category: "Tops",
    subcategory: "Knitwear",
    price: 120,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Ivory", "Navy", "Moss"],
    sizes: ["XS", "S", "M", "L", "XL"],
    material: "Responsible merino wool",
    gender: "unisex",
    styleTags: ["minimal", "office", "elevated basics"],
    description:
      "A fine-gauge knit with a neat mock neck and relaxed fit for layering under coats or blazers.",
    recommendedBecause: "Pairs with your saved trousers",
    popularity: 80,
    freshness: 89,
    saved: false,
    offer: {
      id: "offer_cos_knit",
      retailer: "COS",
      productUrl: "https://www.cos.com/",
      availability: "in_stock",
    },
  },
  {
    id: "prod_ganni_dress",
    brandId: "brand_ganni",
    name: "Printed Mesh Midi Dress",
    category: "Dresses",
    subcategory: "Midi dresses",
    price: 235,
    currency: "USD",
    images: [
      "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?auto=format&fit=crop&w=1000&q=80",
    ],
    colors: ["Floral", "Espresso dot"],
    sizes: ["XXS", "XS", "S", "M", "L"],
    material: "Recycled mesh",
    gender: "women",
    styleTags: ["date night", "playful", "feminine"],
    description:
      "A stretchy printed midi dress with subtle sheerness and an easy silhouette for nights out.",
    recommendedBecause: "New in date-night dresses",
    popularity: 79,
    freshness: 95,
    saved: false,
    offer: {
      id: "offer_ganni_dress",
      retailer: "Ganni",
      productUrl: "https://www.ganni.com/",
      availability: "in_stock",
    },
  },
];

const previewProductTemplates = [
  {
    key: "new-arrival-jacket",
    category: "Outerwear",
    subcategory: "Light jackets",
    name: "Preview New-Arrival Jacket",
    price: 128,
    image:
      "https://images.unsplash.com/photo-1548624313-0396c75e4b1a?auto=format&fit=crop&w=1000&q=80",
    colors: ["Black", "Stone", "Navy"],
    sizes: ["XS", "S", "M", "L", "XL"],
    material: "Cotton blend",
    gender: "unisex" as const,
    tags: ["outerwear", "new arrivals", "everyday"],
  },
  {
    key: "straight-denim",
    category: "Denim",
    subcategory: "Jeans",
    name: "Preview Straight Denim",
    price: 68,
    image:
      "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=1000&q=80",
    colors: ["Blue", "Navy", "Black"],
    sizes: ["24", "25", "26", "27", "28", "29", "30", "31"],
    material: "Cotton denim",
    gender: "unisex" as const,
    tags: ["denim", "casual", "wardrobe staples"],
  },
  {
    key: "soft-knit",
    category: "Tops",
    subcategory: "Knitwear",
    name: "Preview Soft Knit",
    price: 58,
    image:
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1000&q=80",
    colors: ["Ivory", "Grey", "Moss"],
    sizes: ["XS", "S", "M", "L", "XL"],
    material: "Fine-gauge knit",
    gender: "unisex" as const,
    tags: ["knitwear", "minimal", "layering"],
  },
  {
    key: "wide-trouser",
    category: "Pants",
    subcategory: "Trousers",
    name: "Preview Wide Trouser",
    price: 98,
    image:
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=1000&q=80",
    colors: ["Black", "Taupe", "Charcoal"],
    sizes: ["00", "0", "2", "4", "6", "8", "10"],
    material: "Draped twill",
    gender: "women" as const,
    tags: ["office", "tailoring", "minimal"],
  },
  {
    key: "lifestyle-sneaker",
    category: "Sneakers",
    subcategory: "Lifestyle sneakers",
    name: "Preview Lifestyle Sneaker",
    price: 140,
    image:
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=1000&q=80",
    colors: ["White", "Grey", "Black"],
    sizes: ["6", "7", "8", "9", "10", "11", "12"],
    material: "Mesh, suede, rubber",
    gender: "unisex" as const,
    tags: ["sneakers", "sporty", "streetwear"],
  },
  {
    key: "day-dress",
    category: "Dresses",
    subcategory: "Day dresses",
    name: "Preview Day Dress",
    price: 168,
    image:
      "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?auto=format&fit=crop&w=1000&q=80",
    colors: ["Black", "Floral", "Blue"],
    sizes: ["XXS", "XS", "S", "M", "L"],
    material: "Printed woven fabric",
    gender: "women" as const,
    tags: ["dresses", "feminine", "new arrivals"],
  },
  {
    key: "shoulder-bag",
    category: "Bags",
    subcategory: "Shoulder bags",
    name: "Preview Shoulder Bag",
    price: 188,
    image:
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80",
    colors: ["Black", "Cream", "Red"],
    sizes: ["One size"],
    material: "Leather alternative",
    gender: "women" as const,
    tags: ["bags", "accessories", "statement"],
  },
  {
    key: "base-layer-tee",
    category: "Tops",
    subcategory: "Base layers",
    name: "Preview Base-Layer Tee",
    price: 38,
    image:
      "https://images.unsplash.com/photo-1554412933-514a83d2f3c8?auto=format&fit=crop&w=1000&q=80",
    colors: ["White", "Black", "Oat"],
    sizes: ["XXS", "XS", "S", "M", "L", "XL"],
    material: "Stretch jersey",
    gender: "unisex" as const,
    tags: ["basics", "casual", "layering"],
  },
] satisfies Array<{
  key: string;
  category: string;
  subcategory: string;
  name: string;
  price: number;
  image: string;
  colors: string[];
  sizes: string[];
  material: string;
  gender: FashionGender;
  tags: string[];
}>;

export const savedCollections: SavedCollection[] = [
  {
    id: "wishlist",
    title: "Wishlist",
    description: "Everything worth revisiting before buying.",
    productIds: ["prod_cos_wool_coat", "prod_nb_9060", "prod_uniqlo_denim"],
  },
  {
    id: "workwear",
    title: "Workwear",
    description: "Quiet pieces for office days and polished errands.",
    productIds: ["prod_cos_wool_coat", "prod_aritzia_trouser", "prod_cos_knit"],
  },
  {
    id: "under_150",
    title: "Under $150",
    description: "Useful finds that do not need a second spreadsheet.",
    productIds: ["prod_skims_tee", "prod_uniqlo_denim", "prod_cos_knit"],
  },
];

export const fashionCategories = Array.from(
  new Set(fashionProducts.map((product) => product.category)),
).sort();

export const styleInterests = [
  "minimal",
  "streetwear",
  "quiet luxury",
  "vintage",
  "office",
  "date night",
  "casual",
  "feminine",
  "sporty",
  "elevated basics",
  "affordable basics",
];

export const seedStyleProfile = {
  categories: ["Outerwear", "Sneakers", "Tops"],
  brands: ["COS", "New Balance", "Uniqlo"],
  styles: ["minimal", "office", "elevated basics"],
  priceMin: 40,
  priceMax: 300,
};

export function getFashionBrand(brandIdOrSlug: string) {
  return fashionBrands.find(
    (brand) => brand.id === brandIdOrSlug || brand.slug === brandIdOrSlug,
  );
}

export function getFashionProduct(id: string) {
  return (
    fashionProducts.find((product) => product.id === id) ??
    getPreviewProductById(id)
  );
}

export function getProductsForBrand(slug: string) {
  const brand = getFashionBrand(slug);
  if (!brand) return [];
  return fashionProducts.filter((product) => product.brandId === brand.id);
}

export function getPreviewProductsForBrand(
  brandIdOrSlug: string,
  {
    category,
    maxPrice,
    query,
    sort,
    limit = 16,
  }: {
    category?: string;
    maxPrice?: number;
    query?: string;
    sort?: "recommended" | "newest" | "price_low" | "price_high";
    limit?: number;
  } = {},
) {
  const brand = getFashionBrand(brandIdOrSlug);
  if (!brand) return [];
  const normalized = query?.trim().toLowerCase() ?? "";
  const templates = templatesForBrand(brand);
  const products = templates.map((template, index) =>
    buildPreviewProduct(brand, template, index),
  );
  return sortPreviewProducts(
    products.filter((product) => {
      const haystack = [
        product.name,
        product.category,
        product.subcategory,
        product.description,
        brand.name,
        ...product.styleTags,
        ...product.colors,
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!normalized || haystack.includes(normalized) || brand.name.toLowerCase().includes(normalized)) &&
        (!category || product.category === category) &&
        (!maxPrice || (product.salePrice ?? product.price) <= maxPrice)
      );
    }),
    sort,
  ).slice(0, limit);
}

export function isPreviewProduct(product: FashionProduct) {
  return product.id.startsWith("preview_");
}

export function getBrandProductCount(brandIdOrSlug: string) {
  const brand = getFashionBrand(brandIdOrSlug);
  if (!brand) return 0;
  return fashionProducts.filter((product) => product.brandId === brand.id).length;
}

/**
 * Backend parity rule for Browse brand ordering:
 * sort by a user's brand view count when available, then global popularity.
 */
export function getBrowseBrands(viewerBrandViews: Record<string, number> = {}) {
  return [...fashionBrands].sort((a, b) => {
    const viewDelta = (viewerBrandViews[b.id] ?? 0) - (viewerBrandViews[a.id] ?? 0);
    if (viewDelta !== 0) return viewDelta;
    return b.popularity - a.popularity;
  });
}

export function searchFashionBrands(query: string, limit = 30) {
  const normalized = query.trim().toLowerCase();
  const brands = getBrowseBrands();
  if (!normalized) return brands.slice(0, limit);

  return brands
    .filter((brand) =>
      [
        brand.name,
        brand.slug,
        brand.description,
        brand.domain,
        brand.categoryFocus,
        brand.priceTier,
        ...brand.tags,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    )
    .slice(0, limit);
}

export function formatBrandRouteStrategy(value?: string) {
  if (value === "retailer_or_marketplace_feed_first") {
    return "Retailer feed first";
  }
  if (value === "affiliate_or_official_feed_first") {
    return "Affiliate or official feed first";
  }
  return "Route to source";
}

export function getSavedProducts(collectionId = "wishlist") {
  const collection =
    savedCollections.find((item) => item.id === collectionId) ??
    savedCollections[0];
  return collection.productIds
    .map((id) => getFashionProduct(id))
    .filter(Boolean) as FashionProduct[];
}

export function getSimilarProducts(product: FashionProduct, limit = 4) {
  if (isPreviewProduct(product)) {
    return getPreviewProductsForBrand(product.brandId, { limit: limit + 1 })
      .filter((candidate) => candidate.id !== product.id)
      .slice(0, limit);
  }
  return fashionProducts
    .filter((candidate) => candidate.id !== product.id)
    .map((candidate) => ({
      product: candidate,
      score:
        (candidate.category === product.category ? 4 : 0) +
        (candidate.brandId === product.brandId ? 2 : 0) +
        candidate.styleTags.filter((tag) => product.styleTags.includes(tag))
          .length,
    }))
    .sort((a, b) => b.score - a.score || b.product.popularity - a.product.popularity)
    .slice(0, limit)
    .map((entry) => entry.product);
}

export function getDiscoverProducts(filter: string) {
  const sorted = [...fashionProducts].sort((a, b) => {
    if (filter === "sale") {
      return Number(Boolean(b.salePrice)) - Number(Boolean(a.salePrice));
    }
    if (filter === "new") return b.freshness - a.freshness;
    if (filter === "saved") return Number(b.saved) - Number(a.saved);
    return b.popularity + b.freshness - (a.popularity + a.freshness);
  });

  if (filter === "outerwear") {
    return sorted.filter((product) => product.category === "Outerwear");
  }
  if (filter === "sneakers") {
    return sorted.filter((product) => product.category === "Sneakers");
  }
  return diversifyBrands(sorted);
}

export function searchFashionProducts({
  query,
  category,
  brandSlug,
  maxPrice,
  color,
  sort,
}: {
  query?: string;
  category?: string;
  brandSlug?: string;
  maxPrice?: number;
  color?: string;
  sort?: "recommended" | "newest" | "price_low" | "price_high";
}) {
  const normalized = query?.trim().toLowerCase() ?? "";
  const brand = brandSlug ? getFashionBrand(brandSlug) : undefined;

  const results = fashionProducts.filter((product) => {
    const productBrand = getFashionBrand(product.brandId);
    const haystack = [
      product.name,
      product.category,
      product.subcategory,
      product.description,
      productBrand?.name,
      ...product.styleTags,
      ...product.colors,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return (
      (!normalized || haystack.includes(normalized)) &&
      (!category || product.category === category) &&
      (!brand || product.brandId === brand.id) &&
      (!maxPrice || (product.salePrice ?? product.price) <= maxPrice) &&
      (!color ||
        product.colors.some((productColor) =>
          productColor.toLowerCase().includes(color.toLowerCase()),
        ))
    );
  });

  return results.sort((a, b) => {
    if (sort === "newest") return b.freshness - a.freshness;
    if (sort === "price_low") {
      return (a.salePrice ?? a.price) - (b.salePrice ?? b.price);
    }
    if (sort === "price_high") {
      return (b.salePrice ?? b.price) - (a.salePrice ?? a.price);
    }
    return b.popularity + b.freshness - (a.popularity + a.freshness);
  });
}

export function formatProductPrice(product: FashionProduct) {
  const price = formatUsd(product.price);
  if (!product.salePrice) return price;
  return `${formatUsd(product.salePrice)} sale`;
}

export function formatUsd(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function diversifyBrands(products: FashionProduct[]) {
  const output: FashionProduct[] = [];
  const pool = [...products];

  while (pool.length > 0) {
    const recentBrands = output.slice(-2).map((product) => product.brandId);
    const index = pool.findIndex(
      (product) => !recentBrands.includes(product.brandId),
    );
    const [next] = pool.splice(index >= 0 ? index : 0, 1);
    output.push(next);
  }

  return output;
}

function getPreviewProductById(id: string) {
  if (!id.startsWith("preview_")) return undefined;
  const match = id.match(/^preview_(.+)_(.+)$/);
  if (!match) return undefined;
  const slug = match[1]?.replace(/_/g, "-");
  const key = match[2];
  const brand = slug ? getFashionBrand(slug) : undefined;
  if (!brand || !key) return undefined;
  const template = previewProductTemplates.find((item) => item.key === key);
  if (!template) return undefined;
  return buildPreviewProduct(
    brand,
    template,
    previewProductTemplates.findIndex((item) => item.key === key),
  );
}

function templatesForBrand(brand: FashionBrand) {
  const focus = brand.categoryFocus ?? "";
  if (focus.includes("footwear") || focus.includes("sportswear")) {
    return [
      previewProductTemplates[4],
      previewProductTemplates[0],
      previewProductTemplates[7],
      previewProductTemplates[2],
      previewProductTemplates[1],
      previewProductTemplates[3],
    ].filter(Boolean);
  }
  if (focus.includes("bags") || focus.includes("accessories")) {
    return [
      previewProductTemplates[6],
      previewProductTemplates[5],
      previewProductTemplates[0],
      previewProductTemplates[2],
      previewProductTemplates[3],
      previewProductTemplates[7],
    ].filter(Boolean);
  }
  if (focus.includes("multi_brand")) {
    return previewProductTemplates;
  }
  return [
    previewProductTemplates[7],
    previewProductTemplates[2],
    previewProductTemplates[1],
    previewProductTemplates[0],
    previewProductTemplates[3],
    previewProductTemplates[5],
    previewProductTemplates[6],
    previewProductTemplates[4],
  ].filter(Boolean);
}

function buildPreviewProduct(
  brand: FashionBrand,
  template: (typeof previewProductTemplates)[number],
  index: number,
): FashionProduct {
  const priceMultiplier =
    brand.priceTier === "luxury"
      ? 2.8
      : brand.priceTier?.includes("premium")
        ? 1.45
        : brand.priceTier?.includes("value")
          ? 0.82
          : 1;
  const price = Math.max(28, Math.round(template.price * priceMultiplier));
  const slugId = brand.slug.replace(/-/g, "_");
  const productId = `preview_${slugId}_${template.key}`;
  return {
    id: productId,
    brandId: brand.id,
    name: `${brand.name} ${template.name}`,
    category: template.category,
    subcategory: template.subcategory,
    price,
    currency: "USD",
    images: [template.image],
    colors: template.colors,
    sizes: template.sizes,
    material: template.material,
    gender: template.gender,
    styleTags: [...template.tags, ...(brand.tags ?? []).slice(0, 2), "preview"],
    description:
      `Preview-mode Zoe card for ${brand.name}. This is a local catalog placeholder generated from route metadata until an approved product feed is connected.`,
    recommendedBecause: "Preview catalog pending approved feed",
    popularity: Math.max(40, brand.popularity - index * 3),
    freshness: Math.max(55, 98 - index * 4),
    saved: false,
    offer: {
      id: `offer_${productId}`,
      retailer: brand.name,
      productUrl: brand.websiteUrl,
      availability: "in_stock",
    },
  };
}

function sortPreviewProducts(
  products: FashionProduct[],
  sort?: "recommended" | "newest" | "price_low" | "price_high",
) {
  return [...products].sort((a, b) => {
    if (sort === "newest") return b.freshness - a.freshness;
    if (sort === "price_low") return (a.salePrice ?? a.price) - (b.salePrice ?? b.price);
    if (sort === "price_high") return (b.salePrice ?? b.price) - (a.salePrice ?? a.price);
    return b.popularity + b.freshness - (a.popularity + a.freshness);
  });
}
