# Zoe Fashion Brand Routing Seed — Codex Agent Guide

Generated file: `Zoe_Fashion_Brand_Routing_Seed.csv`
Rows: 737 seed brands / retailers / marketplaces.

## Purpose

This file is a practical seed catalog for building Zoe's all-in-one fashion discovery app. It is **not a literal list of every fashion brand in the world**. No static file can be complete because brands launch, close, change domains, move platforms, and alter affiliate availability constantly.

The goal is to give Codex a high-quality starting set of brands and retailers to route into Zoe through the safest and most scalable sources.

## Core product rule

Zoe should aggregate product data through allowed product-data routes, not blindly scrape brand websites.

Recommended source priority:

1. Affiliate/product catalog feeds: Impact, Rakuten, CJ, Awin, Partnerize, ShareASale, Skimlinks/Sovrn, direct affiliate programs.
2. Direct brand/retailer partnerships: product feed, API, SFTP, CSV, JSON, XML, Google Merchant-style feed.
3. Shopify/commerce platform integration with permission: Storefront/Admin GraphQL, product feed, app credentials.
4. Public structured data only where permitted: sitemap, JSON-LD Product markup, Schema.org Product/Offer, canonical URLs.
5. Website deep-link only when no data rights are available.

## CSV columns

- `brand_id`: stable Zoe seed ID.
- `brand_name`: display name.
- `brand_type`: brand, retailer, marketplace, or brand_or_retailer.
- `category_focus`: main routing category.
- `price_tier`: value, mid, premium, luxury, or mixed.
- `primary_region`: rough geography.
- `official_site`: likely official website root.
- `domain`: parsed website domain.
- `priority`: P0 = first integration wave, P1 = second wave, P2/P3 = expansion.
- `route_strategy`: first-choice ingestion strategy.
- `affiliate_network_candidates`: networks Codex should check first.
- `api_feed_route_hint`: how to approach product data.
- `website_probe_hint`: what automated probe should check.
- `shopify_probe`: auto-detect only; do not assume.
- `robots_terms_check_required`: always yes.
- `catalog_coverage_goal`: fields Zoe should collect for product cards and filters.
- `notes`: brand-specific ingestion notes.
- `verification_status`: all rows are seed-unverified and must be checked before production.

## Suggested Codex build tasks

### 1. Build importer

Create a script that reads `Zoe_Fashion_Brand_Routing_Seed.csv` and upserts rows into:

```sql
brands(
  id,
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
```

### 2. Build website verification job

For every row:

- Normalize domain.
- Check HTTP status.
- Resolve redirects.
- Check `robots.txt`.
- Check for obvious e-commerce platform hints.
- Check for `/sitemap.xml` and product-related sitemaps.
- Check for JSON-LD Product markup only if terms permit.
- Store all findings in `brand_route_checks`.

### 3. Build affiliate lookup job

For each brand/domain:

- Search approved affiliate networks and partner dashboards.
- Store network, advertiser ID, feed availability, commission terms, approval status, product count, and refresh frequency.
- Do not import products unless Zoe has approval or feed rights.

### 4. Product feed ingestion target schema

Use this as the normalized product target:

```sql
product_groups(id, brand_id, canonical_title, category_id, description, gender, color_family, material_summary, image_primary_url, status)
product_variants(id, product_group_id, source_product_id, color_name, normalized_color, size, size_system, sku, gtin, mpn, image_url, availability_status)
offers(id, product_variant_id, retailer_id, source, price, currency, sale_price, availability, product_url, affiliate_url, deep_link_url, last_seen_at)
```

### 5. Expansion strategy

After importing this seed file, expand coverage by:

- Reading affiliate product catalogs and adding advertisers/brands found there.
- Adding all brands from top multi-brand retailers in Zoe's catalog.
- Adding brands requested by users in Search.
- Adding brands from FashionUnited/Good On You style directories after validating source rights and manual review.
- Adding direct brand partners through a brand portal.

## MVP integration order

1. P0 retailers/marketplaces first: they provide broad catalog coverage quickly.
2. P0 mass/contemporary/sports brands: high search demand.
3. P1 footwear, bags, jewelry, streetwear, denim.
4. P2 luxury direct/retailer-routed brands and niche indie brands.
5. P3 kids/family and long-tail categories.

## Legal/compliance guardrails

- Do not bypass robots.txt.
- Do not scrape when brand terms prohibit it.
- Do not copy images/product text unless licensed or allowed by feed terms.
- Prefer affiliate feeds, official APIs, direct partnership feeds, or brand-approved product catalogs.
- Store source attribution and last-updated timestamp for every product.

## Notes for Zoe product design

This file supports the two most important app modes:

1. RedNote-like Discover feed: random but personalized product discovery based on search, saves, clicks, brands, category interests, and social signals.
2. Precise Browse/Search mode: exact filters by brand, category, price, size, color, material, occasion, availability, and retailer.
