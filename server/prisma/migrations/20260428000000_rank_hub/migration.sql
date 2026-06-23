-- Rank Hub: official city rankings, city-linked personal lists, and quick votes.

-- ========== Enums ==========

CREATE TYPE "RankingListType" AS ENUM (
  'official_city_connected',
  'custom_personal'
);

CREATE TYPE "OfficialCityCategory" AS ENUM (
  'best_spots',
  'restaurant',
  'cafe',
  'bar',
  'date_night',
  'study_spot',
  'hidden_gem',
  'new_rising',
  'cheap_eats'
);

CREATE TYPE "ContributionSource" AS ENUM (
  'official_personal_lists',
  'pairwise_votes',
  'hybrid'
);

CREATE TYPE "CityMembershipRole" AS ENUM (
  'viewer',
  'participant',
  'qualified_local',
  'verified_local'
);

-- ========== Cities ==========

CREATE TABLE "cities" (
  "id"                 TEXT NOT NULL PRIMARY KEY,
  "name"               TEXT NOT NULL,
  "state"              TEXT,
  "country"            TEXT NOT NULL,
  "activeRankersCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "cities_name_state_country_key"
  ON "cities"("name", "state", "country");

CREATE TABLE "official_city_ranking_lists" (
  "id"                      TEXT NOT NULL PRIMARY KEY,
  "cityId"                  TEXT NOT NULL,
  "title"                   TEXT NOT NULL,
  "slug"                    TEXT NOT NULL,
  "category"                "OfficialCityCategory" NOT NULL,
  "isOfficial"              BOOLEAN NOT NULL DEFAULT true,
  "acceptsUserContribution" BOOLEAN NOT NULL DEFAULT true,
  "contributionSource"      "ContributionSource" NOT NULL DEFAULT 'hybrid',
  "activeRankersCount"      INTEGER NOT NULL DEFAULT 0,
  "lastRecalculatedAt"      TIMESTAMP(3),
  "createdAt"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"               TIMESTAMP(3) NOT NULL,
  CONSTRAINT "official_city_ranking_lists_cityId_fkey"
    FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "official_city_ranking_lists_cityId_slug_key"
  ON "official_city_ranking_lists"("cityId", "slug");
CREATE INDEX "official_city_ranking_lists_cityId_category_idx"
  ON "official_city_ranking_lists"("cityId", "category");

-- ========== Existing table extensions ==========

ALTER TABLE "objects" ADD COLUMN "cityId" TEXT;
ALTER TABLE "objects"
  ADD CONSTRAINT "objects_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE SET NULL;
CREATE INDEX "objects_cityId_idx" ON "objects"("cityId");

ALTER TABLE "ranking_lists"
  ADD COLUMN "cityId" TEXT,
  ADD COLUMN "listType" "RankingListType" NOT NULL DEFAULT 'custom_personal',
  ADD COLUMN "countsTowardCityRanking" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "linkedCityRankingListId" TEXT;
ALTER TABLE "ranking_lists"
  ADD CONSTRAINT "ranking_lists_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE SET NULL;
ALTER TABLE "ranking_lists"
  ADD CONSTRAINT "ranking_lists_linkedCityRankingListId_fkey"
  FOREIGN KEY ("linkedCityRankingListId")
  REFERENCES "official_city_ranking_lists"("id") ON DELETE SET NULL;
CREATE INDEX "ranking_lists_cityId_idx" ON "ranking_lists"("cityId");
CREATE INDEX "ranking_lists_linkedCityRankingListId_idx"
  ON "ranking_lists"("linkedCityRankingListId");
CREATE INDEX "ranking_lists_listType_idx" ON "ranking_lists"("listType");

-- ========== Rank Hub signals ==========

CREATE TABLE "city_ranking_entries" (
  "id"                   TEXT NOT NULL PRIMARY KEY,
  "cityRankingListId"    TEXT NOT NULL,
  "objectId"             TEXT NOT NULL,
  "rank"                 INTEGER NOT NULL,
  "previousRank"         INTEGER,
  "citytasteScore"       DOUBLE PRECISION NOT NULL DEFAULT 0,
  "rawRankPoints"        DOUBLE PRECISION NOT NULL DEFAULT 0,
  "confidenceMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "recencyMultiplier"    DOUBLE PRECISION NOT NULL DEFAULT 1,
  "localRankersCount"    INTEGER NOT NULL DEFAULT 0,
  "movement"             "RankMovement" NOT NULL DEFAULT 'new',
  "movementDelta"        INTEGER,
  "tagsSummary"          TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            TIMESTAMP(3) NOT NULL,
  CONSTRAINT "city_ranking_entries_cityRankingListId_fkey"
    FOREIGN KEY ("cityRankingListId")
    REFERENCES "official_city_ranking_lists"("id") ON DELETE CASCADE,
  CONSTRAINT "city_ranking_entries_objectId_fkey"
    FOREIGN KEY ("objectId") REFERENCES "objects"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX "city_ranking_entries_cityRankingListId_objectId_key"
  ON "city_ranking_entries"("cityRankingListId", "objectId");
CREATE UNIQUE INDEX "city_ranking_entries_cityRankingListId_rank_key"
  ON "city_ranking_entries"("cityRankingListId", "rank");
CREATE INDEX "city_ranking_entries_cityRankingListId_idx"
  ON "city_ranking_entries"("cityRankingListId");
CREATE INDEX "city_ranking_entries_objectId_idx"
  ON "city_ranking_entries"("objectId");

CREATE TABLE "user_city_memberships" (
  "id"          TEXT NOT NULL PRIMARY KEY,
  "userId"      TEXT NOT NULL,
  "cityId"      TEXT NOT NULL,
  "role"        "CityMembershipRole" NOT NULL DEFAULT 'viewer',
  "isHomeCity"  BOOLEAN NOT NULL DEFAULT false,
  "trustWeight" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_city_memberships_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "user_city_memberships_cityId_fkey"
    FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "user_city_memberships_userId_cityId_key"
  ON "user_city_memberships"("userId", "cityId");
CREATE INDEX "user_city_memberships_cityId_idx"
  ON "user_city_memberships"("cityId");

CREATE TABLE "pairwise_votes" (
  "id"                        TEXT NOT NULL PRIMARY KEY,
  "userId"                    TEXT NOT NULL,
  "cityId"                    TEXT NOT NULL,
  "officialCityRankingListId" TEXT NOT NULL,
  "objectAId"                 TEXT NOT NULL,
  "objectBId"                 TEXT NOT NULL,
  "selectedObjectId"          TEXT,
  "skipped"                   BOOLEAN NOT NULL DEFAULT false,
  "contextPrompt"             TEXT NOT NULL,
  "trustWeightAtVoteTime"     DOUBLE PRECISION NOT NULL DEFAULT 1,
  "createdAt"                 TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pairwise_votes_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "pairwise_votes_cityId_fkey"
    FOREIGN KEY ("cityId") REFERENCES "cities"("id") ON DELETE CASCADE,
  CONSTRAINT "pairwise_votes_officialCityRankingListId_fkey"
    FOREIGN KEY ("officialCityRankingListId")
    REFERENCES "official_city_ranking_lists"("id") ON DELETE CASCADE,
  CONSTRAINT "pairwise_votes_objectAId_fkey"
    FOREIGN KEY ("objectAId") REFERENCES "objects"("id") ON DELETE RESTRICT,
  CONSTRAINT "pairwise_votes_objectBId_fkey"
    FOREIGN KEY ("objectBId") REFERENCES "objects"("id") ON DELETE RESTRICT,
  CONSTRAINT "pairwise_votes_selectedObjectId_fkey"
    FOREIGN KEY ("selectedObjectId") REFERENCES "objects"("id") ON DELETE SET NULL
);
CREATE INDEX "pairwise_votes_userId_officialCityRankingListId_createdAt_idx"
  ON "pairwise_votes"("userId", "officialCityRankingListId", "createdAt");
CREATE INDEX "pairwise_votes_officialCityRankingListId_createdAt_idx"
  ON "pairwise_votes"("officialCityRankingListId", "createdAt");
CREATE INDEX "pairwise_votes_cityId_idx" ON "pairwise_votes"("cityId");
