-- RedNote-style retention personalization primitives.

CREATE TYPE "DiscoveryLocationMode" AS ENUM ('home_city', 'anywhere');
CREATE TYPE "LocationPermissionState" AS ENUM ('unknown', 'denied', 'granted');

ALTER TABLE "users"
  ADD COLUMN "homeCityId" TEXT,
  ADD COLUMN "preferredCityId" TEXT,
  ADD COLUMN "discoveryLocationMode" "DiscoveryLocationMode" NOT NULL DEFAULT 'home_city',
  ADD COLUMN "locationPermissionState" "LocationPermissionState" NOT NULL DEFAULT 'unknown',
  ADD COLUMN "interestTopics" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "users"
  ADD CONSTRAINT "users_homeCityId_fkey"
    FOREIGN KEY ("homeCityId") REFERENCES "cities"("id") ON DELETE SET NULL,
  ADD CONSTRAINT "users_preferredCityId_fkey"
    FOREIGN KEY ("preferredCityId") REFERENCES "cities"("id") ON DELETE SET NULL;

CREATE INDEX "users_homeCityId_idx" ON "users"("homeCityId");
CREATE INDEX "users_preferredCityId_idx" ON "users"("preferredCityId");

CREATE TABLE "recent_searches" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "normalizedQuery" TEXT NOT NULL,
  "inferredCategory" TEXT,
  "lastResultType" TEXT,
  "lastResultId" TEXT,
  "hits" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "recent_searches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recent_searches_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX "recent_searches_userId_normalizedQuery_key"
  ON "recent_searches"("userId", "normalizedQuery");
CREATE INDEX "recent_searches_userId_updatedAt_idx"
  ON "recent_searches"("userId", "updatedAt");

CREATE TABLE "followed_searches" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "normalizedQuery" TEXT NOT NULL,
  "inferredCategory" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "followed_searches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "followed_searches_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX "followed_searches_userId_normalizedQuery_key"
  ON "followed_searches"("userId", "normalizedQuery");
CREATE INDEX "followed_searches_userId_updatedAt_idx"
  ON "followed_searches"("userId", "updatedAt");
