import { Hono } from "hono";
import { Prisma } from "@prisma/client";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { optionalAuth, type AuthVariables } from "../auth/middleware.js";
import { prisma } from "../db.js";
import {
  fetchSpotifyCatalogItem,
  searchSpotifyCatalog,
  spotifyConfigured,
  type SpotifySearchHit,
} from "../lib/spotify.js";

const searchSchema = z.object({
  provider: z.enum(["spotify"]).default("spotify"),
  type: z.enum(["album", "track", "all"]).default("all"),
  q: z.string().min(1).max(120),
  market: z.string().length(2).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

const upsertSchema = z.object({
  provider: z.enum(["spotify"]).default("spotify"),
  itemType: z.enum(["album", "track"]),
  providerItemId: z.string().min(1).max(200),
  market: z.string().length(2).optional(),
});

export const musicRouter = new Hono<{ Variables: AuthVariables }>()
  .get("/search", optionalAuth, zValidator("query", searchSchema), async (c) => {
    const q = c.req.valid("query");
    const viewer = c.var.user;
    const connectedMarket = viewer
      ? (
          await prisma.connectedAccount.findUnique({
            where: { userId_provider: { userId: viewer.id, provider: "spotify" } },
            select: { market: true, disconnectedAt: true },
          })
        )
      : null;

    const spotifyItems = await searchSpotifyCatalog({
      query: q.q,
      type: q.type,
      limit: q.limit,
      market:
        q.market ??
        (connectedMarket?.disconnectedAt ? null : connectedMarket?.market) ??
        "US",
    });
    return c.json({
      spotifyItems,
      unavailable: !spotifyConfigured(),
      attribution: "Content and artwork from Spotify",
    });
  })
  .post("/spotify/upsert", zValidator("json", upsertSchema), async (c) => {
    const body = c.req.valid("json");
    const hit = await fetchSpotifyCatalogItem({
      itemType: body.itemType,
      providerItemId: body.providerItemId,
      market: body.market ?? "US",
    });
    const object = await upsertMusicObject(hit, body.market ?? "US");
    return c.json({
      object,
      spotifyItem: hit,
      attribution: "Content and artwork from Spotify",
    }, 201);
  });

async function upsertMusicObject(hit: SpotifySearchHit, market: string) {
  const existing = await prisma.musicProviderItem.findUnique({
    where: {
      provider_itemType_providerItemId: {
        provider: "spotify",
        itemType: hit.itemType,
        providerItemId: hit.providerItemId,
      },
    },
    select: { objectId: true },
  });

  const objectType = hit.itemType === "track" ? "track" : "album";
  const descriptor = hit.releaseDate
    ? `${hit.itemType === "track" ? "Song" : "Album"} · ${hit.releaseDate}`
    : hit.itemType === "track"
      ? "Song on Spotify"
      : "Album on Spotify";

  if (existing) {
    return prisma.object.update({
      where: { id: existing.objectId },
      data: {
        type: objectType,
        title: hit.title,
        subtitle: hit.subtitle,
        tags: tagsFor(hit),
        shortDescriptor: descriptor,
        heroImage: hit.artworkUrl,
        metadata: metadataFor(hit, market),
        musicProviderItems: {
          update: {
            where: {
              provider_itemType_providerItemId: {
                provider: "spotify",
                itemType: hit.itemType,
                providerItemId: hit.providerItemId,
              },
            },
            data: musicProviderData(hit, market),
          },
        },
      },
      include: { musicProviderItems: true },
    });
  }

  return prisma.object.create({
    data: {
      type: objectType,
      title: hit.title,
      subtitle: hit.subtitle,
      tags: tagsFor(hit),
      shortDescriptor: descriptor,
      heroImage: hit.artworkUrl,
      metadata: metadataFor(hit, market),
      musicProviderItems: {
        create: musicProviderData(hit, market),
      },
    },
    include: { musicProviderItems: true },
  });
}

function musicProviderData(hit: SpotifySearchHit, market: string) {
  return {
    provider: "spotify" as const,
    itemType: hit.itemType,
    providerItemId: hit.providerItemId,
    spotifyUri: hit.spotifyUri,
    webUrl: hit.webUrl,
    artworkUrl: hit.artworkUrl,
    artists: hit.artists,
    albumName: hit.albumName,
    albumProviderId: hit.albumProviderId,
    releaseDate: hit.releaseDate,
    durationMs: hit.durationMs,
    explicit: hit.explicit,
    market,
    rawMetadata: hit as unknown as Prisma.InputJsonObject,
    refreshedAt: new Date(),
  };
}

function metadataFor(hit: SpotifySearchHit, market: string) {
  return {
    provider: "spotify",
    itemType: hit.itemType,
    providerItemId: hit.providerItemId,
    spotifyUri: hit.spotifyUri,
    spotifyWebUrl: hit.webUrl,
    artworkUrl: hit.artworkUrl,
    artists: hit.artists,
    albumName: hit.albumName,
    albumProviderId: hit.albumProviderId,
    releaseDate: hit.releaseDate,
    durationMs: hit.durationMs,
    explicit: hit.explicit,
    market,
    attribution: "Content and artwork from Spotify",
  } satisfies Prisma.InputJsonObject;
}

function tagsFor(hit: SpotifySearchHit) {
  return [
    hit.itemType === "track" ? "song" : "album",
    "spotify",
    ...hit.artists.slice(0, 4).map((artist) =>
      artist.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    ),
  ].filter(Boolean).slice(0, 8);
}
