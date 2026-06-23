-- Fashion brand/product routing foundation.
-- Route metadata is imported from the PRD CSV; product tables stay empty until
-- approved feeds or partner sources are connected.

CREATE TABLE "brands" (
  "id" TEXT NOT NULL,
  "seed_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "brand_type" TEXT NOT NULL,
  "category_focus" TEXT NOT NULL,
  "price_tier" TEXT NOT NULL,
  "primary_region" TEXT NOT NULL,
  "official_site" TEXT,
  "domain" TEXT,
  "priority" TEXT NOT NULL,
  "route_strategy" TEXT NOT NULL,
  "verification_status" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "brands_seed_id_key" ON "brands"("seed_id");
CREATE UNIQUE INDEX "brands_slug_key" ON "brands"("slug");
CREATE INDEX "brands_priority_name_idx" ON "brands"("priority", "name");
CREATE INDEX "brands_name_idx" ON "brands"("name");

CREATE TABLE "brand_route_checks" (
  "id" TEXT NOT NULL,
  "brand_id" TEXT NOT NULL,
  "resolved_url" TEXT,
  "http_status" INTEGER,
  "robots_allowed" BOOLEAN,
  "terms_checked" BOOLEAN NOT NULL DEFAULT false,
  "platform_hint" TEXT,
  "sitemap_url" TEXT,
  "product_feed_hint" TEXT,
  "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "brand_route_checks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "brand_route_checks_brand_id_checked_at_idx"
  ON "brand_route_checks"("brand_id", "checked_at");
ALTER TABLE "brand_route_checks"
  ADD CONSTRAINT "brand_route_checks_brand_id_fkey"
  FOREIGN KEY ("brand_id") REFERENCES "brands"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "brand_feed_sources" (
  "id" TEXT NOT NULL,
  "brand_id" TEXT NOT NULL,
  "source_type" TEXT NOT NULL,
  "source_name" TEXT NOT NULL,
  "affiliate_network" TEXT,
  "advertiser_id" TEXT,
  "feed_url" TEXT,
  "api_base_url" TEXT,
  "approval_status" TEXT NOT NULL DEFAULT 'pending',
  "feed_rights_status" TEXT NOT NULL DEFAULT 'pending',
  "refresh_frequency" TEXT,
  "last_synced_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "brand_feed_sources_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "brand_feed_sources_brand_id_source_type_source_name_key"
  ON "brand_feed_sources"("brand_id", "source_type", "source_name");
CREATE INDEX "brand_feed_sources_approval_status_idx"
  ON "brand_feed_sources"("approval_status");
ALTER TABLE "brand_feed_sources"
  ADD CONSTRAINT "brand_feed_sources_brand_id_fkey"
  FOREIGN KEY ("brand_id") REFERENCES "brands"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "product_groups" (
  "id" TEXT NOT NULL,
  "brand_id" TEXT NOT NULL,
  "canonical_title" TEXT NOT NULL,
  "category_id" TEXT,
  "description" TEXT,
  "gender" TEXT,
  "color_family" TEXT,
  "material_summary" TEXT,
  "image_primary_url" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_groups_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "product_groups_brand_id_status_last_seen_at_idx"
  ON "product_groups"("brand_id", "status", "last_seen_at");
CREATE INDEX "product_groups_category_id_idx" ON "product_groups"("category_id");
ALTER TABLE "product_groups"
  ADD CONSTRAINT "product_groups_brand_id_fkey"
  FOREIGN KEY ("brand_id") REFERENCES "brands"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "product_variants" (
  "id" TEXT NOT NULL,
  "product_group_id" TEXT NOT NULL,
  "source_product_id" TEXT NOT NULL,
  "color_name" TEXT,
  "normalized_color" TEXT,
  "size" TEXT,
  "size_system" TEXT,
  "sku" TEXT,
  "gtin" TEXT,
  "mpn" TEXT,
  "image_url" TEXT,
  "availability_status" TEXT NOT NULL DEFAULT 'unknown',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "product_variants_product_group_id_idx"
  ON "product_variants"("product_group_id");
CREATE INDEX "product_variants_source_product_id_idx"
  ON "product_variants"("source_product_id");
CREATE INDEX "product_variants_sku_idx" ON "product_variants"("sku");
ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_product_group_id_fkey"
  FOREIGN KEY ("product_group_id") REFERENCES "product_groups"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "offers" (
  "id" TEXT NOT NULL,
  "product_variant_id" TEXT NOT NULL,
  "retailer_id" TEXT,
  "source" TEXT NOT NULL,
  "price" DECIMAL(10,2),
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "sale_price" DECIMAL(10,2),
  "availability" TEXT NOT NULL DEFAULT 'unknown',
  "product_url" TEXT NOT NULL,
  "affiliate_url" TEXT,
  "deep_link_url" TEXT,
  "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "offers_product_variant_id_idx" ON "offers"("product_variant_id");
CREATE INDEX "offers_availability_idx" ON "offers"("availability");
ALTER TABLE "offers"
  ADD CONSTRAINT "offers_product_variant_id_fkey"
  FOREIGN KEY ("product_variant_id") REFERENCES "product_variants"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "user_brand_signals" (
  "id" TEXT NOT NULL,
  "user_id" TEXT,
  "brand_id" TEXT,
  "product_group_id" TEXT,
  "event_type" TEXT NOT NULL,
  "query" TEXT,
  "source_screen" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_brand_signals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "user_brand_signals_user_id_created_at_idx"
  ON "user_brand_signals"("user_id", "created_at");
CREATE INDEX "user_brand_signals_brand_id_created_at_idx"
  ON "user_brand_signals"("brand_id", "created_at");
CREATE INDEX "user_brand_signals_product_group_id_created_at_idx"
  ON "user_brand_signals"("product_group_id", "created_at");
ALTER TABLE "user_brand_signals"
  ADD CONSTRAINT "user_brand_signals_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_brand_signals"
  ADD CONSTRAINT "user_brand_signals_brand_id_fkey"
  FOREIGN KEY ("brand_id") REFERENCES "brands"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "user_brand_signals"
  ADD CONSTRAINT "user_brand_signals_product_group_id_fkey"
  FOREIGN KEY ("product_group_id") REFERENCES "product_groups"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
