-- Limit official city rankings to Places to Go, Restaurants, and Cafes.

-- Preserve personal lists that were linked to official categories that no
-- longer exist. They remain user-visible custom lists but stop contributing to
-- city rankings before the obsolete official rows are deleted.
UPDATE "ranking_lists"
SET
  "listType" = 'custom_personal',
  "countsTowardCityRanking" = false,
  "linkedCityRankingListId" = NULL
WHERE "linkedCityRankingListId" IN (
  SELECT "id"
  FROM "official_city_ranking_lists"
  WHERE "category"::text IN (
    'bar',
    'date_night',
    'study_spot',
    'hidden_gem',
    'new_rising',
    'cheap_eats'
  )
);

-- Dependent city ranking entries and pairwise votes cascade through their
-- foreign keys.
DELETE FROM "official_city_ranking_lists"
WHERE "category"::text IN (
  'bar',
  'date_night',
  'study_spot',
  'hidden_gem',
  'new_rising',
  'cheap_eats'
);

ALTER TYPE "OfficialCityCategory" RENAME TO "OfficialCityCategory_old";

CREATE TYPE "OfficialCityCategory" AS ENUM (
  'places_to_go',
  'restaurant',
  'cafe'
);

ALTER TABLE "official_city_ranking_lists"
  ALTER COLUMN "category" TYPE "OfficialCityCategory"
  USING (
    CASE "category"::text
      WHEN 'best_spots' THEN 'places_to_go'
      ELSE "category"::text
    END
  )::"OfficialCityCategory";

DROP TYPE "OfficialCityCategory_old";

UPDATE "official_city_ranking_lists" AS official
SET
  "title" = city."name" || '''s Best Places to Go',
  "slug" = 'best-places-to-go'
FROM "cities" AS city
WHERE
  official."cityId" = city."id"
  AND official."category" = 'places_to_go';

UPDATE "ranking_lists"
SET "category" = 'places_to_go'
WHERE
  "listType" = 'official_city_connected'
  AND "linkedCityRankingListId" IN (
    SELECT "id"
    FROM "official_city_ranking_lists"
    WHERE "category" = 'places_to_go'
  );
