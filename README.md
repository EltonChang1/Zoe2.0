# Zoef

> A mobile-first fashion discovery and browsing app.

Zoef is the fashion-focused evolution of the original Zoe prototype. The app is being tuned toward the product direction in [`PRD/Zoe_Fashion_PRD.md`](./PRD/Zoe_Fashion_PRD.md) and [`PRD/Zoe_Fashion_Build_And_Ship_Guide.md`](./PRD/Zoe_Fashion_Build_And_Ship_Guide.md): catalog-first discovery, precise browsing filters, saved collections, brand pages, product detail pages, and outbound retailer routing.

## What is in this repo

- [`app/`](./app) - Expo Router mobile app routes.
- [`components/`](./components) - Shared UI primitives, navigation, and product cards.
- [`data/fashion.ts`](./data/fashion.ts) - MVP fashion catalog seed data and local search/recommendation helpers.
- [`PRD/`](./PRD) - Product requirements and build/ship guardrails.
- [`server/`](./server) - Existing backend foundation from the original Zoe app. It still needs the catalog schema/API migration described in the fashion build guide.

## Current MVP shape

- **Discover** - RedNote-like product feed powered by local catalog seed data.
- **Browse** - Fashion search and filters for category, brand, price, and sort order.
- **Saved** - Collection-oriented saved product surface.
- **Profile** - Style profile, onboarding signals, followed brands, and collections.
- **Product detail** - Images, brand, price, colors, sizes, material, availability, similar items, and outbound retailer link.
- **Brand detail** - Brand profile, tags, follow CTA, website link, and product grid.

## Getting Started

```bash
npm install
npm run start
```

Then press `i` for iOS Simulator, `a` for Android emulator, or scan the QR with Expo Go.

Useful checks:

```bash
npm run typecheck
npm run lint
```

## Product Guardrails

- Catalog objects are the source of truth.
- Discover and Browse are different surfaces.
- Filters should move to backend/search-index queries before production.
- Every product detail needs an outbound route.
- Saves should work from Discover, Browse, Detail, Brand, and Similar Items.
- User actions should feed recommendations.
- Brand diversity and product data quality matter.

## Backend Follow-Up

The current Zoef UI uses local seed data so the product direction is visible immediately. The next backend pass should implement the guide's catalog foundation:

- `brands`, `categories`, `product_groups`, `product_variants`, `offers`, `product_media`
- `saved_collections`, `saved_items`, `user_events`, `brand_follows`, `outbound_clicks`
- `/api/discover/feed`, `/api/search`, `/api/products/:id`, `/api/brands/:slug`, `/api/saved`, and `/api/r/:offerId`
- Search facets from a real database or search index, not frontend memory
- Browse brand ordering should sort by authenticated user's brand view counts first, then global brand popularity until enough user data exists.
