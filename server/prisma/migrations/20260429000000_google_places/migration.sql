-- Google Places identity for catalog objects.
-- Existing Zoe-created objects keep these nullable; Google-backed objects
-- get a stable provider/place-id pair so rankings and posts reuse one object.

ALTER TABLE "objects"
  ADD COLUMN "externalProvider" TEXT,
  ADD COLUMN "externalPlaceId" TEXT,
  ADD COLUMN "externalPlaceIdRefreshedAt" TIMESTAMP(3),
  ADD COLUMN "primaryType" TEXT,
  ADD COLUMN "externalTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE UNIQUE INDEX "objects_externalProvider_externalPlaceId_key"
  ON "objects"("externalProvider", "externalPlaceId");
