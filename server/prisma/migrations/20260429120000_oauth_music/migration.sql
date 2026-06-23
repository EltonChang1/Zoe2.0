-- OAuth sign-in, connected Spotify accounts, and provider-backed music objects.

ALTER TYPE "ObjectType" ADD VALUE IF NOT EXISTS 'track';

CREATE TYPE "AuthProvider" AS ENUM ('google', 'apple');
CREATE TYPE "ConnectedProvider" AS ENUM ('spotify');
CREATE TYPE "MusicProvider" AS ENUM ('spotify');
CREATE TYPE "MusicProviderItemType" AS ENUM ('album', 'track');

ALTER TABLE "users"
  ALTER COLUMN "passwordHash" DROP NOT NULL;

CREATE TABLE "user_auth_providers" (
  "id"                TEXT NOT NULL PRIMARY KEY,
  "userId"            TEXT NOT NULL,
  "provider"          "AuthProvider" NOT NULL,
  "providerAccountId" TEXT NOT NULL,
  "email"             TEXT,
  "emailVerified"     BOOLEAN NOT NULL DEFAULT false,
  "displayName"       TEXT,
  "avatarUrl"         TEXT,
  "rawProfile"        JSONB,
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_auth_providers_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "user_auth_providers_provider_providerAccountId_key"
  ON "user_auth_providers"("provider", "providerAccountId");
CREATE INDEX "user_auth_providers_userId_idx"
  ON "user_auth_providers"("userId");

CREATE TABLE "connected_accounts" (
  "id"                    TEXT NOT NULL PRIMARY KEY,
  "userId"                TEXT NOT NULL,
  "provider"              "ConnectedProvider" NOT NULL,
  "providerAccountId"     TEXT NOT NULL,
  "displayName"           TEXT,
  "email"                 TEXT,
  "avatarUrl"             TEXT,
  "market"                TEXT,
  "scopes"                TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "encryptedAccessToken"  TEXT,
  "encryptedRefreshToken" TEXT,
  "accessTokenExpiresAt"  TIMESTAMP(3),
  "rawProfile"            JSONB,
  "disconnectedAt"        TIMESTAMP(3),
  "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"             TIMESTAMP(3) NOT NULL,
  CONSTRAINT "connected_accounts_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "connected_accounts_userId_provider_key"
  ON "connected_accounts"("userId", "provider");
CREATE UNIQUE INDEX "connected_accounts_provider_providerAccountId_key"
  ON "connected_accounts"("provider", "providerAccountId");
CREATE INDEX "connected_accounts_disconnectedAt_idx"
  ON "connected_accounts"("disconnectedAt");

CREATE TABLE "oauth_states" (
  "state"        TEXT NOT NULL PRIMARY KEY,
  "provider"     "ConnectedProvider" NOT NULL,
  "userId"       TEXT NOT NULL,
  "codeVerifier" TEXT NOT NULL,
  "redirectUri"  TEXT NOT NULL,
  "expiresAt"    TIMESTAMP(3) NOT NULL,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "oauth_states_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE INDEX "oauth_states_userId_idx"
  ON "oauth_states"("userId");
CREATE INDEX "oauth_states_expiresAt_idx"
  ON "oauth_states"("expiresAt");

CREATE TABLE "music_provider_items" (
  "id"              TEXT NOT NULL PRIMARY KEY,
  "objectId"        TEXT NOT NULL,
  "provider"        "MusicProvider" NOT NULL,
  "itemType"        "MusicProviderItemType" NOT NULL,
  "providerItemId"  TEXT NOT NULL,
  "spotifyUri"      TEXT,
  "webUrl"          TEXT NOT NULL,
  "artworkUrl"      TEXT,
  "artists"         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "albumName"       TEXT,
  "albumProviderId" TEXT,
  "releaseDate"     TEXT,
  "durationMs"      INTEGER,
  "explicit"        BOOLEAN NOT NULL DEFAULT false,
  "market"          TEXT,
  "rawMetadata"     JSONB,
  "refreshedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "music_provider_items_objectId_fkey"
    FOREIGN KEY ("objectId") REFERENCES "objects"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "music_provider_items_provider_itemType_providerItemId_key"
  ON "music_provider_items"("provider", "itemType", "providerItemId");
CREATE UNIQUE INDEX "music_provider_items_objectId_provider_key"
  ON "music_provider_items"("objectId", "provider");
CREATE INDEX "music_provider_items_objectId_idx"
  ON "music_provider_items"("objectId");
CREATE INDEX "music_provider_items_provider_itemType_idx"
  ON "music_provider_items"("provider", "itemType");
