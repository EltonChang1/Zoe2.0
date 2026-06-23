-- Add first-class post images, blog posts, and ranking-entry images.

ALTER TYPE "DetailLayout" ADD VALUE IF NOT EXISTS 'blog_story';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PostKind') THEN
    CREATE TYPE "PostKind" AS ENUM ('place', 'music', 'blog', 'ranking_update');
  END IF;
END $$;

ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "postKind" "PostKind" NOT NULL DEFAULT 'place';
ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT NOT NULL DEFAULT '';

UPDATE "posts" p
SET "imageUrl" = COALESCE(NULLIF(p."imageUrl", ''), o."heroImage", '')
FROM "objects" o
WHERE p."objectId" = o."id" AND p."imageUrl" = '';

UPDATE "posts" p
SET "postKind" = CASE
  WHEN o."type" IN ('album', 'track') THEN 'music'::"PostKind"
  ELSE 'place'::"PostKind"
END
FROM "objects" o
WHERE p."objectId" = o."id";

ALTER TABLE "posts" ALTER COLUMN "objectId" DROP NOT NULL;

ALTER TABLE "ranking_entries" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
