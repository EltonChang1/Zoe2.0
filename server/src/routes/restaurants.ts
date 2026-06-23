import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { prisma } from "../db.js";
import {
  currentUser,
  optionalAuth,
  requireAuth,
  type AuthVariables,
} from "../auth/middleware.js";
import { HttpError } from "../http/errors.js";
import { idParam } from "../http/validate.js";
import { getHiddenUserIds } from "../lib/moderation.js";
import { isRestaurantLikeObject } from "../lib/restaurant-social.js";

const mapQuerySchema = z.object({
  cityId: idParam.optional(),
  limit: z.coerce.number().int().min(1).max(250).default(150),
});

const recommendationsQuerySchema = z.object({
  cityId: idParam.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const restaurantsRouter = new Hono<{ Variables: AuthVariables }>()
  .post(
    "/:objectId/want-to-try",
    requireAuth,
    zValidator("param", z.object({ objectId: idParam })),
    async (c) => {
      const me = currentUser(c);
      const { objectId } = c.req.valid("param");
      const object = await prisma.object.findUnique({
        where: { id: objectId },
        select: {
          id: true,
          type: true,
          primaryType: true,
          externalTypes: true,
          metadata: true,
        },
      });
      if (!object) throw HttpError.notFound("Restaurant not found");
      if (!isRestaurantLikeObject(object)) {
        throw HttpError.badRequest("Want-to-try can only be used on restaurants, cafes, bars, or food places");
      }

      const bookmark = await prisma.userRestaurantBookmark.upsert({
        where: {
          userId_objectId_status: {
            userId: me.id,
            objectId,
            status: "want_to_try",
          },
        },
        create: { userId: me.id, objectId, status: "want_to_try" },
        update: {},
      });
      return c.json({ bookmark }, 201);
    },
  )
  .delete(
    "/:objectId/want-to-try",
    requireAuth,
    zValidator("param", z.object({ objectId: idParam })),
    async (c) => {
      const me = currentUser(c);
      const { objectId } = c.req.valid("param");
      await prisma.userRestaurantBookmark
        .delete({
          where: {
            userId_objectId_status: {
              userId: me.id,
              objectId,
              status: "want_to_try",
            },
          },
        })
        .catch(() => undefined);
      return c.json({ ok: true });
    },
  )
  .get(
    "/map",
    optionalAuth,
    zValidator("query", mapQuerySchema),
    async (c) => {
      const viewer = c.var.user;
      const { cityId, limit } = c.req.valid("query");
      const hidden = await getHiddenUserIds(viewer?.id);
      const visibleListFilter = visibleListWhere(viewer?.id, hidden);
      const followedIds = viewer ? await readFollowedIds(viewer.id, hidden) : [];

      const rows = await prisma.object.findMany({
        where: {
          latitude: { not: null },
          longitude: { not: null },
          type: { in: ["restaurant", "cafe", "bar", "place"] },
          ...(cityId ? { cityId } : {}),
        },
        orderBy: [{ city: "asc" }, { title: "asc" }],
        take: limit * 2,
        include: {
          entries: {
            where: { list: visibleListFilter },
            take: 12,
            orderBy: { rank: "asc" },
            include: {
              list: {
                select: {
                  id: true,
                  title: true,
                  ownerId: true,
                  owner: {
                    select: {
                      id: true,
                      handle: true,
                      displayName: true,
                      avatarUrl: true,
                    },
                  },
                },
              },
            },
          },
          restaurantBookmarks: {
            where: {
              userId: viewer?.id ?? "__anonymous__",
              status: "want_to_try",
            },
            take: 1,
          },
          restaurantVisits: {
            where:
              hidden.length > 0
                ? { authorId: { notIn: hidden } }
                : undefined,
            take: 8,
            orderBy: { createdAt: "desc" },
            include: {
              author: {
                select: {
                  id: true,
                  handle: true,
                  displayName: true,
                  avatarUrl: true,
                },
              },
              dishes: { orderBy: { createdAt: "asc" } },
            },
          },
        },
      });

      const pins = rows
        .filter(isRestaurantLikeObject)
        .slice(0, limit)
        .map((object) => {
          const rankedByMe = Boolean(
            viewer && object.entries.some((entry) => entry.list.ownerId === viewer.id),
          );
          const friendRankings = viewer
            ? object.entries.filter((entry) =>
                followedIds.includes(entry.list.ownerId),
              )
            : [];
          const friendVisits = viewer
            ? object.restaurantVisits.filter((visit) =>
                followedIds.includes(visit.authorId),
              )
            : [];
          const wantToTryByMe = Boolean(
            viewer && object.restaurantBookmarks.length > 0,
          );

          return {
            id: object.id,
            object: {
              id: object.id,
              type: object.type,
              title: object.title,
              subtitle: object.subtitle,
              city: object.city,
              neighborhood: object.neighborhood,
              heroImage: object.heroImage,
            },
            latitude: object.latitude,
            longitude: object.longitude,
            status: rankedByMe
              ? "ranked"
              : wantToTryByMe
                ? "want_to_try"
                : friendRankings.length > 0 || friendVisits.length > 0
                  ? "friend"
                  : "city",
            rankedByMe,
            wantToTryByMe,
            friendRankers: friendRankings.map((entry) => entry.list.owner),
            recentVisits: object.restaurantVisits.map((visit) => ({
              id: visit.id,
              author: visit.author,
              labels: visit.labels,
              dishes: visit.dishes,
              visitedAt: visit.visitedAt,
              note: visit.note,
            })),
            stats: {
              rankedCount: object.entries.length,
              friendRankedCount: friendRankings.length,
              friendVisitedCount: friendVisits.length,
            },
          };
        });

      return c.json({ pins });
    },
  )
  .get(
    "/recommendations",
    optionalAuth,
    zValidator("query", recommendationsQuerySchema),
    async (c) => {
      const viewer = c.var.user;
      const { cityId, limit } = c.req.valid("query");
      const hidden = await getHiddenUserIds(viewer?.id);
      const visibleListFilter = visibleListWhere(viewer?.id, hidden);
      const followedIds = viewer ? await readFollowedIds(viewer.id, hidden) : [];
      const taste = viewer ? await readTasteFingerprint(viewer.id) : null;

      const entries = await prisma.rankingEntry.findMany({
        where: {
          list: visibleListFilter,
          object: {
            type: { in: ["restaurant", "cafe", "bar", "place"] },
            ...(cityId ? { cityId } : {}),
          },
        },
        take: 500,
        orderBy: { rank: "asc" },
        include: {
          object: true,
          list: {
            select: {
              id: true,
              title: true,
              ownerId: true,
              owner: {
                select: {
                  id: true,
                  handle: true,
                  displayName: true,
                  avatarUrl: true,
                },
              },
            },
          },
          restaurantVisit: {
            include: { dishes: true },
          },
        },
      });

      const seenByViewer = viewer
        ? new Set(
            (
              await prisma.rankingEntry.findMany({
                where: { list: { ownerId: viewer.id } },
                select: { objectId: true },
              })
            ).map((entry) => entry.objectId),
          )
        : new Set<string>();

      const scored = new Map<string, RestaurantRecommendationBucket>();
      for (const entry of entries) {
        if (!isRestaurantLikeObject(entry.object)) continue;
        if (viewer && entry.list.ownerId === viewer.id) continue;
        if (seenByViewer.has(entry.objectId)) continue;

        const bucket =
          scored.get(entry.objectId) ??
          ({
            object: entry.object,
            score: 0,
            reasons: new Set<string>(),
            friendRankers: [],
            topDishes: new Map<string, number>(),
          } satisfies RestaurantRecommendationBucket);

        const friendBoost = followedIds.includes(entry.list.ownerId) ? 8 : 0;
        const rankScore = Math.max(1, 12 - entry.rank);
        const tasteScore = taste ? objectTasteScore(taste, entry.object, entry.restaurantVisit) : 0;
        bucket.score += rankScore + friendBoost + tasteScore;
        if (friendBoost > 0) {
          bucket.reasons.add("Loved by friends");
          bucket.friendRankers.push(entry.list.owner);
        }
        if (tasteScore > 0) bucket.reasons.add("Matches your taste");
        if (entry.rank <= 3) bucket.reasons.add("Highly ranked");
        for (const dish of entry.restaurantVisit?.dishes ?? []) {
          if (dish.recommended) {
            bucket.topDishes.set(
              dish.name,
              (bucket.topDishes.get(dish.name) ?? 0) + 1,
            );
          }
        }
        scored.set(entry.objectId, bucket);
      }

      const recommendations = [...scored.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((bucket) => ({
          object: {
            id: bucket.object.id,
            type: bucket.object.type,
            title: bucket.object.title,
            subtitle: bucket.object.subtitle,
            city: bucket.object.city,
            neighborhood: bucket.object.neighborhood,
            heroImage: bucket.object.heroImage,
            latitude: bucket.object.latitude,
            longitude: bucket.object.longitude,
          },
          score: Math.round(bucket.score * 10) / 10,
          reasons: [...bucket.reasons],
          friendRankers: dedupeUsers(bucket.friendRankers),
          topDishes: [...bucket.topDishes.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([name, count]) => ({ name, count })),
        }));

      return c.json({ recommendations });
    },
  );

type UserSnapshot = {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

type RestaurantRecommendationBucket = {
  object: {
    id: string;
    type: string;
    title: string;
    subtitle: string | null;
    city: string | null;
    neighborhood: string | null;
    heroImage: string | null;
    primaryType: string | null;
    externalTypes: string[];
    metadata: unknown;
    latitude: number | null;
    longitude: number | null;
  };
  score: number;
  reasons: Set<string>;
  friendRankers: UserSnapshot[];
  topDishes: Map<string, number>;
};

type TasteFingerprint = {
  cities: Set<string>;
  labels: Set<string>;
  placeTypes: Set<string>;
  dishes: Set<string>;
};

async function readFollowedIds(userId: string, hidden: string[]) {
  const follows = await prisma.follow.findMany({
    where: { followerId: userId },
    select: { followeeId: true },
  });
  return follows
    .map((follow) => follow.followeeId)
    .filter((id) => !hidden.includes(id));
}

function visibleListWhere(viewerId: string | null | undefined, hidden: string[]) {
  return {
    AND: [
      ...(hidden.length > 0 ? [{ ownerId: { notIn: hidden } }] : []),
      viewerId
        ? { OR: [{ ownerId: viewerId }, { visibility: "public" as const }] }
        : { visibility: "public" as const },
    ],
  };
}

async function readTasteFingerprint(userId: string): Promise<TasteFingerprint> {
  const visits = await prisma.restaurantVisit.findMany({
    where: { authorId: userId },
    include: { object: true, dishes: true },
    take: 200,
    orderBy: { createdAt: "desc" },
  });
  return {
    cities: new Set(visits.map((visit) => visit.object.city).filter(Boolean) as string[]),
    labels: new Set(visits.flatMap((visit) => visit.labels.map(normalizeToken))),
    placeTypes: new Set(
      visits.flatMap((visit) => [
        visit.object.primaryType,
        ...visit.object.externalTypes,
      ]).filter(Boolean) as string[],
    ),
    dishes: new Set(visits.flatMap((visit) => visit.dishes.map((dish) => normalizeToken(dish.name)))),
  };
}

function objectTasteScore(
  taste: TasteFingerprint,
  object: RestaurantRecommendationBucket["object"],
  visit: { labels: string[]; dishes: Array<{ name: string }> } | null,
) {
  let score = 0;
  if (object.city && taste.cities.has(object.city)) score += 1.5;
  for (const type of [object.primaryType, ...object.externalTypes]) {
    if (type && taste.placeTypes.has(type)) score += 1.25;
  }
  for (const label of visit?.labels ?? []) {
    if (taste.labels.has(normalizeToken(label))) score += 1;
  }
  for (const dish of visit?.dishes ?? []) {
    if (taste.dishes.has(normalizeToken(dish.name))) score += 1;
  }
  return Math.min(score, 8);
}

function dedupeUsers(users: UserSnapshot[]) {
  const seen = new Set<string>();
  return users.filter((user) => {
    if (seen.has(user.id)) return false;
    seen.add(user.id);
    return true;
  });
}

function normalizeToken(value: string) {
  return value.trim().toLowerCase();
}
