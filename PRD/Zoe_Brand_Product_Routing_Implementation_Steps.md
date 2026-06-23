# Zoe Brand Product Routing Implementation Steps

## Goal

When a user searches or filters by any routed brand in Zoe, Zoe should show that brand's newest products in Zoe's product-card format. The experience should feel like browsing the brand's own site, but inside Zoe: current items, images, prices, colors, sizes, availability, product detail pages, and outbound links back to the brand or retailer.

The current app has brand route metadata for 737 brands, but most brands do not yet have product data. The work below turns routed brands into product-bearing brands.

## Product Rule

Do not treat the brand routing seed as a product catalog. It is only the map of where and how Zoe should get products.

Use product sources in this order:

1. Affiliate/product catalog feeds.
2. Direct brand or retailer product feeds.
3. Official partner API, SFTP, CSV, JSON, XML, or Google Merchant-style feed.
4. Shopify Storefront/Admin API only with permission.
5. Public structured data only when terms and robots allow it.
6. Website outbound route only when Zoe does not have product-data rights.

Zoe should not blindly scrape brand websites.

## Desired User Experience

### Browse Search

When the user types a brand name in the Browse search bar:

1. Search matches the brand from `fashionBrandRouteSeeds`.
2. Zoe opens or suggests the brand page.
3. If product data exists, Zoe shows the brand's newest products.
4. If product data does not exist yet, Zoe shows a routed-but-not-ingested state and the outbound website link.

### Filter Popup

Inside the Filter popup:

1. Brand filter should include every routed brand.
2. Selecting a brand should filter product results to that brand.
3. If that brand has no ingested products, show an empty state that explains product ingestion is pending.
4. Once ingestion is complete, the same filter should show the newest items from that brand.

### Home Feed

The Home feed should include products from routed brands when product data exists.

When a user searches, views, saves, or follows a brand:

1. Store that brand signal.
2. Increase that brand's weight in the Home feed.
3. Show the newest eligible products from that brand mixed with other relevant products.
4. Avoid showing only one brand unless the user is in a brand-specific context.

## Data Model Needed

Add production tables based on the existing PRD target schema.

```sql
brands(
  id,
  seed_id,
  name,
  slug,
  brand_type,
  category_focus,
  price_tier,
  primary_region,
  official_site,
  domain,
  priority,
  route_strategy,
  verification_status,
  created_at,
  updated_at
)

brand_route_checks(
  id,
  brand_id,
  resolved_url,
  http_status,
  robots_allowed,
  terms_checked,
  platform_hint,
  sitemap_url,
  product_feed_hint,
  checked_at
)

brand_feed_sources(
  id,
  brand_id,
  source_type,
  source_name,
  affiliate_network,
  advertiser_id,
  feed_url,
  api_base_url,
  approval_status,
  feed_rights_status,
  refresh_frequency,
  last_synced_at,
  created_at,
  updated_at
)

product_groups(
  id,
  brand_id,
  canonical_title,
  category_id,
  description,
  gender,
  color_family,
  material_summary,
  image_primary_url,
  status,
  first_seen_at,
  last_seen_at,
  created_at,
  updated_at
)

product_variants(
  id,
  product_group_id,
  source_product_id,
  color_name,
  normalized_color,
  size,
  size_system,
  sku,
  gtin,
  mpn,
  image_url,
  availability_status,
  created_at,
  updated_at
)

offers(
  id,
  product_variant_id,
  retailer_id,
  source,
  price,
  currency,
  sale_price,
  availability,
  product_url,
  affiliate_url,
  deep_link_url,
  last_seen_at,
  created_at,
  updated_at
)
```

## Normalized Product Contract

Every ingested product must become this Zoe app shape:

```ts
type ZoeProductCard = {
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
    availability: "in_stock" | "low_stock" | "out_of_stock";
  };
};
```

This keeps brand products rendering through the existing `FashionProductCard`, product detail page, brand page, and Home feed.

## Implementation Steps

### Step 1: Import Every Routed Brand

Source:

- `PRD/Zoe_Fashion_Brand_Routing_Seed.csv`
- `data/fashionBrandRoutes.ts`

Tasks:

1. Build a backend importer that reads the CSV or generated route seed.
2. Upsert every row into `brands`.
3. Preserve stable seed IDs like `ZFB0001`.
4. Generate stable slugs exactly once.
5. Mark all brands as `seed_unverified_verify_before_integration` until checked.

Acceptance:

- All 737 brands exist in the backend `brands` table.
- `GET /api/brands` returns all routed brands.
- `GET /api/brands/:slug` works for every routed brand.

### Step 2: Verify Brand Routes

Tasks:

1. Normalize the domain.
2. Resolve redirects.
3. Check HTTP status.
4. Check `robots.txt`.
5. Check terms or mark manual review required.
6. Detect product feed hints, sitemap hints, Shopify hints, or affiliate feed hints.
7. Save findings in `brand_route_checks`.

Acceptance:

- Every brand has a latest route check.
- Brands that cannot be safely ingested remain outbound-only.
- Zoe never imports product data from blocked or unapproved routes.

### Step 3: Find Product Data Sources

For each brand:

1. Check affiliate networks first.
2. Check retailer and marketplace feeds for that brand.
3. Check direct partnership feed availability.
4. Check whether the brand offers a partner API or product feed.
5. Store each possible source in `brand_feed_sources`.

Source priority:

```text
approved affiliate feed
approved direct brand feed
approved retailer feed containing the brand
approved partner API
permitted structured product data
outbound-only route
```

Acceptance:

- Each brand has at least one source record.
- Source status is one of `approved`, `pending`, `blocked`, `not_found`, or `outbound_only`.
- Product ingestion only runs for approved sources.

### Step 4: Build Feed Connectors

Create one connector per source type:

1. `affiliateFeedConnector`
2. `merchantCsvConnector`
3. `merchantJsonConnector`
4. `merchantXmlConnector`
5. `shopifyPartnerConnector`
6. `structuredDataConnector`

Each connector should output the same intermediate product shape:

```ts
type RawProductCandidate = {
  sourceName: string;
  sourceProductId: string;
  brandName: string;
  title: string;
  description?: string;
  category?: string;
  productUrl: string;
  affiliateUrl?: string;
  imageUrls: string[];
  price?: number;
  salePrice?: number;
  currency?: string;
  color?: string;
  size?: string;
  sku?: string;
  gtin?: string;
  mpn?: string;
  availability?: string;
  material?: string;
  gender?: string;
  firstSeenAt?: string;
  updatedAt?: string;
};
```

Acceptance:

- Every connector can ingest products without writing directly to app-facing tables.
- Every connector logs source, rights status, sync status, and errors.

### Step 5: Normalize Products Into Zoe Format

Tasks:

1. Match incoming `brandName` or source advertiser to a Zoe `brand_id`.
2. Normalize title, category, subcategory, gender, color, size, material, and availability.
3. Group duplicate variants under one `product_group`.
4. Store variants in `product_variants`.
5. Store price and outbound URL in `offers`.
6. Keep image URLs only when feed terms allow image display.

Deduping rule:

```text
same brand + normalized title + normalized color + source product id/sku/gtin
```

Acceptance:

- Brand products render with Zoe product cards.
- Product detail pages have images, price, brand, sizes, colors, availability, and outbound route.
- Products without valid image, price, product URL, or rights status should not be published.

### Step 6: Add Product APIs

Add or extend API endpoints:

```text
GET /api/search?q=&category=&brand=&priceMin=&priceMax=&size=&color=&availability=&sort=&cursor=&limit=40
GET /api/brands
GET /api/brands/:slug
GET /api/brands/:slug/products?sort=newest&cursor=&limit=40
GET /api/products/:id
GET /api/feed/home?cursor=&limit=40
POST /api/outbound-clicks
```

Search behavior:

1. If `q` matches a brand, return brand matches and products from that brand.
2. If `brand` filter is set, return products from that brand.
3. Default brand sort should be newest first inside brand pages.
4. Global search can sort by recommended, newest, price low, price high.

Acceptance:

- Filtering by any brand slug does not fail.
- Brands with products return product cards.
- Brands without products return a clear empty state.

### Step 7: Update Browse Filter

Current file:

- `app/(tabs)/search.tsx`

Tasks:

1. Keep all brands inside the Filter popup.
2. Do not show all brands on the main Browse screen.
3. Let the user search from the top search bar.
4. Brand matches should appear only after the user types.
5. Selecting a brand from the popup should call search with `brand=<slug>`.
6. Product results should be fetched from the backend instead of the local `fashionProducts` array.

Acceptance:

- User can type `New Balance` and see New Balance products.
- User can type or filter `UPPAbaby`; if products are ingested, newest UPPAbaby items appear.
- If no products exist, show the brand page route and ingestion-pending state.

### Step 8: Update Brand Pages

Current file:

- `app/brand/[slug].tsx`

Tasks:

1. Fetch brand details from `GET /api/brands/:slug`.
2. Fetch products from `GET /api/brands/:slug/products?sort=newest`.
3. Render products with the existing `FashionProductCard`.
4. Keep the routed-for-ingestion state only when product count is zero.
5. Keep `Open site` as fallback and outbound path.

Acceptance:

- Every routed brand has a page.
- Product-bearing brands show newest products.
- Empty brands still have clear route metadata and outbound link.

### Step 9: Update Home Feed

Current file:

- `app/(tabs)/index.tsx`

Tasks:

1. Replace local demo feed with `GET /api/feed/home`.
2. Include newest products from brands the user searched, viewed, saved, or followed.
3. Mix in globally fresh products from P0/P1 brands.
4. Avoid more than three products from the same brand in a row.
5. Exclude products that are out of stock unless the user explicitly filters for them.

Ranking starter formula:

```text
score =
  freshness_score * 0.35
+ brand_affinity_score * 0.25
+ category_match_score * 0.20
+ popularity_score * 0.10
+ sale_or_availability_score * 0.10
```

Acceptance:

- If a user searches `Ganni`, Home starts showing newer Ganni products.
- If a user follows `New Balance`, Home includes newer New Balance products.
- Home remains multi-brand unless the user chooses a brand context.

### Step 10: Track User Brand Signals

Store these events:

```text
brand_searched
brand_viewed
brand_followed
brand_unfollowed
product_viewed
product_saved
product_unsaved
outbound_clicked
filter_applied
```

Each event should include:

```text
user_id
brand_id
product_id, when available
query, when available
source_screen
created_at
```

Acceptance:

- Brand searches affect Home feed ranking.
- Brand follows affect Home feed ranking.
- Product views and saves improve category and brand recommendations.

### Step 11: Add Refresh Jobs

Run product refresh by priority:

```text
P0 brands: every 2-6 hours
P1 brands: every 6-12 hours
P2 brands: daily
P3 brands: weekly or on demand
```

Each refresh should:

1. Fetch approved source data.
2. Normalize products.
3. Upsert products, variants, and offers.
4. Mark stale offers unavailable.
5. Update `last_seen_at`.
6. Log counts: created, updated, unavailable, skipped, errors.

Acceptance:

- New brand items appear automatically.
- Removed or sold-out items stop appearing as available.
- Product cards stay fresh without manual app releases.

### Step 12: Publication Rules

Only publish a product if:

1. Brand is known.
2. Source is approved.
3. Image use is allowed.
4. Product URL exists.
5. Price or offer exists.
6. Availability is known.
7. Product maps to a Zoe category.

Do not publish if:

1. Source is blocked.
2. Robots or terms prohibit ingestion.
3. Image rights are unclear.
4. Product data is too incomplete.
5. Product appears duplicated or malformed.

## Frontend Migration Plan

### Phase 1: Keep Local Demo, Add Backend Shape

1. Keep `data/fashion.ts` for demo fallback.
2. Add API types matching `FashionProduct`.
3. Add React Query hooks:

```ts
useBrandSearch(query)
useBrandProducts(slug)
useFashionSearch(filters)
useHomeFashionFeed()
```

### Phase 2: Browse Uses Backend

1. Search bar calls backend search.
2. Filter popup calls backend search.
3. Brand matches come from backend brands endpoint.
4. Product cards render backend products.

### Phase 3: Brand Pages Use Backend

1. Brand page fetches brand by slug.
2. Brand page fetches newest products.
3. Empty state only appears when product count is zero.

### Phase 4: Home Uses Backend

1. Home fetches personalized feed.
2. User brand signals influence ranking.
3. Local demo products remain fallback only.

## Example Flow

### User Searches `New Balance`

1. User types `new balance`.
2. Frontend calls:

```text
GET /api/search?q=new%20balance&sort=newest
```

3. Backend identifies `New Balance` as a brand match.
4. Backend returns:

```json
{
  "brandMatches": [{ "slug": "new-balance", "name": "New Balance" }],
  "products": [
    {
      "brandId": "brand_new_balance",
      "name": "9060 Sneaker",
      "category": "Sneakers",
      "price": 150,
      "salePrice": 128,
      "images": ["..."],
      "offer": {
        "productUrl": "https://www.newbalance.com/...",
        "availability": "in_stock"
      }
    }
  ]
}
```

5. Frontend renders Zoe product cards.
6. Backend records `brand_searched`.
7. Home feed starts weighting newer New Balance products higher.

## Completion Checklist

- [ ] All 737 brands imported into backend `brands`.
- [ ] Every brand has route verification status.
- [ ] Every brand has at least one source status.
- [ ] Approved feeds ingest into normalized product tables.
- [ ] Browse search returns brand matches and product cards.
- [ ] Filter popup can select any brand.
- [ ] Brand pages show newest products.
- [ ] Empty brand pages show route status and outbound link.
- [ ] Product detail pages show full product information.
- [ ] Home feed includes newest products from searched/followed brands.
- [ ] Outbound links are tracked.
- [ ] Product refresh jobs keep products current.

## Definition of Done

This work is complete when a user can search or filter for any routed brand and one of two correct things happens:

1. If Zoe has approved product data for the brand, the newest products appear in Zoe's product-card format and can be opened in Zoe product detail.
2. If Zoe does not yet have approved product data for the brand, Zoe shows the brand route, status, and outbound website link without pretending products are available.

