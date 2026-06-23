-- First-class restaurant social metadata: mentions, visit companions,
-- ordered dishes, want-to-try bookmarks, and map coordinates.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RestaurantBookmarkStatus') THEN
    CREATE TYPE "RestaurantBookmarkStatus" AS ENUM ('want_to_try');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RestaurantMealType') THEN
    CREATE TYPE "RestaurantMealType" AS ENUM (
      'breakfast',
      'brunch',
      'lunch',
      'dinner',
      'dessert',
      'drinks',
      'other'
    );
  END IF;
END $$;

ALTER TABLE "objects" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "objects" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;

UPDATE "objects"
SET
  "latitude" = NULLIF(("metadata" #>> '{location,latitude}'), '')::DOUBLE PRECISION,
  "longitude" = NULLIF(("metadata" #>> '{location,longitude}'), '')::DOUBLE PRECISION
WHERE "metadata" #>> '{location,latitude}' IS NOT NULL
  AND "metadata" #>> '{location,longitude}' IS NOT NULL
  AND "latitude" IS NULL
  AND "longitude" IS NULL;

CREATE INDEX IF NOT EXISTS "objects_latitude_longitude_idx"
  ON "objects"("latitude", "longitude");

CREATE TABLE IF NOT EXISTS "post_mentions" (
  "id"          TEXT NOT NULL PRIMARY KEY,
  "postId"      TEXT NOT NULL,
  "userId"      TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "post_mentions_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE,
  CONSTRAINT "post_mentions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "post_mentions_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "post_mentions_postId_userId_key"
  ON "post_mentions"("postId", "userId");
CREATE INDEX IF NOT EXISTS "post_mentions_userId_createdAt_idx"
  ON "post_mentions"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "post_mentions_createdById_idx"
  ON "post_mentions"("createdById");

CREATE TABLE IF NOT EXISTS "restaurant_visits" (
  "id"             TEXT NOT NULL PRIMARY KEY,
  "authorId"       TEXT NOT NULL,
  "objectId"       TEXT NOT NULL,
  "postId"         TEXT,
  "rankingEntryId" TEXT,
  "visitedAt"      TIMESTAMP(3),
  "mealType"       "RestaurantMealType",
  "priceTier"      INTEGER,
  "note"           TEXT,
  "labels"         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "restaurant_visits_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "restaurant_visits_objectId_fkey"
    FOREIGN KEY ("objectId") REFERENCES "objects"("id") ON DELETE CASCADE,
  CONSTRAINT "restaurant_visits_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE,
  CONSTRAINT "restaurant_visits_rankingEntryId_fkey"
    FOREIGN KEY ("rankingEntryId") REFERENCES "ranking_entries"("id") ON DELETE CASCADE,
  CONSTRAINT "restaurant_visits_surface_check"
    CHECK (("postId" IS NOT NULL) OR ("rankingEntryId" IS NOT NULL)),
  CONSTRAINT "restaurant_visits_priceTier_check"
    CHECK ("priceTier" IS NULL OR ("priceTier" BETWEEN 1 AND 4))
);
CREATE UNIQUE INDEX IF NOT EXISTS "restaurant_visits_postId_key"
  ON "restaurant_visits"("postId");
CREATE UNIQUE INDEX IF NOT EXISTS "restaurant_visits_rankingEntryId_key"
  ON "restaurant_visits"("rankingEntryId");
CREATE INDEX IF NOT EXISTS "restaurant_visits_authorId_createdAt_idx"
  ON "restaurant_visits"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "restaurant_visits_objectId_createdAt_idx"
  ON "restaurant_visits"("objectId", "createdAt");

CREATE TABLE IF NOT EXISTS "restaurant_visit_companions" (
  "visitId"   TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "restaurant_visit_companions_pk"
    PRIMARY KEY ("visitId", "userId"),
  CONSTRAINT "restaurant_visit_companions_visitId_fkey"
    FOREIGN KEY ("visitId") REFERENCES "restaurant_visits"("id") ON DELETE CASCADE,
  CONSTRAINT "restaurant_visit_companions_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "restaurant_visit_companions_userId_createdAt_idx"
  ON "restaurant_visit_companions"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "restaurant_visit_dishes" (
  "id"          TEXT NOT NULL PRIMARY KEY,
  "visitId"     TEXT NOT NULL,
  "name"        TEXT NOT NULL,
  "note"        TEXT,
  "recommended" BOOLEAN NOT NULL DEFAULT false,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "restaurant_visit_dishes_visitId_fkey"
    FOREIGN KEY ("visitId") REFERENCES "restaurant_visits"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "restaurant_visit_dishes_visitId_idx"
  ON "restaurant_visit_dishes"("visitId");
CREATE INDEX IF NOT EXISTS "restaurant_visit_dishes_name_idx"
  ON "restaurant_visit_dishes"("name");

CREATE TABLE IF NOT EXISTS "user_restaurant_bookmarks" (
  "id"        TEXT NOT NULL PRIMARY KEY,
  "userId"    TEXT NOT NULL,
  "objectId"  TEXT NOT NULL,
  "status"    "RestaurantBookmarkStatus" NOT NULL DEFAULT 'want_to_try',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_restaurant_bookmarks_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "user_restaurant_bookmarks_objectId_fkey"
    FOREIGN KEY ("objectId") REFERENCES "objects"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_restaurant_bookmarks_userId_objectId_status_key"
  ON "user_restaurant_bookmarks"("userId", "objectId", "status");
CREATE INDEX IF NOT EXISTS "user_restaurant_bookmarks_userId_status_createdAt_idx"
  ON "user_restaurant_bookmarks"("userId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "user_restaurant_bookmarks_objectId_status_idx"
  ON "user_restaurant_bookmarks"("objectId", "status");
