import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { prisma } from "../db.js";
import { HttpError } from "../http/errors.js";
import { idParam } from "../http/validate.js";
import {
  currentUser,
  optionalAuth,
  requireAuth,
  type AuthVariables,
} from "../auth/middleware.js";
import { recalculateCityRankingList } from "../lib/city-ranking.js";

const cityQuerySchema = z.object({
  city_id: idParam.optional(),
  cityId: idParam.optional(),
});

const personalQuerySchema = cityQuerySchema;

const quickVoteQuerySchema = z.object({
  city_id: idParam.optional(),
  cityId: idParam.optional(),
  list_id: idParam.optional(),
  listId: idParam.optional(),
  count: z.coerce.number().int().min(1).max(10).default(5),
});

const quickVoteBodySchema = z.object({
  cityId: idParam,
  listId: idParam,
  votes: z
    .array(
      z.object({
        objectAId: idParam,
        objectBId: idParam,
        selectedObjectId: idParam.nullable().optional(),
        skipped: z.boolean().default(false),
        contextPrompt: z.string().min(1).max(160),
      }),
    )
    .min(1)
    .max(10),
});

export const rankHubRouter = new Hono<{ Variables: AuthVariables }>()
  .get("/cities", async (c) => {
    const cities = await prisma.city.findMany({
      orderBy: [{ activeRankersCount: "desc" }, { name: "asc" }],
    });
    return c.json({ cities });
  })
  .get(
    "/city",
    optionalAuth,
    zValidator("query", cityQuerySchema),
    async (c) => {
      const cityId = readCityId(c.req.valid("query"));
      if (!cityId) {
        return c.json({
          city: null,
          featuredLists: [],
          communityPulse: [],
        });
      }

      const city = await prisma.city.findUnique({ where: { id: cityId } });
      if (!city) throw HttpError.notFound("City not found");

      const featuredLists = await prisma.officialCityRankingList.findMany({
        where: { cityId },
        include: {
          entries: {
            orderBy: { rank: "asc" },
            take: 5,
            include: { object: true },
          },
        },
      });

      const communityPulse = await prisma.cityRankingEntry.findMany({
        where: {
          cityRankingList: { cityId },
          movement: { in: ["up", "down", "new"] },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 5,
        include: {
          object: true,
          cityRankingList: {
            select: { id: true, title: true, category: true },
          },
        },
      });

      return c.json({
        city,
        featuredLists: sortFeaturedLists(featuredLists),
        communityPulse,
      });
    },
  )
  .get(
    "/city-lists/:id",
    optionalAuth,
    zValidator("param", z.object({ id: idParam })),
    async (c) => {
      const viewer = c.var.user;
      const { id } = c.req.valid("param");
      const list = await prisma.officialCityRankingList.findUnique({
        where: { id },
        include: {
          city: true,
          entries: {
            orderBy: { rank: "asc" },
            include: { object: true },
          },
        },
      });
      if (!list) throw HttpError.notFound("Official city ranking not found");

      const viewerList = viewer
        ? await prisma.rankingList.findFirst({
            where: {
              ownerId: viewer.id,
              linkedCityRankingListId: list.id,
              listType: "official_city_connected",
            },
            select: { id: true, _count: { select: { entries: true } } },
          })
        : null;

      return c.json({
        list,
        viewer: {
          officialPersonalListId: viewerList?.id ?? null,
          officialPersonalEntryCount: viewerList?._count.entries ?? 0,
        },
      });
    },
  )
  .get(
    "/personal",
    optionalAuth,
    zValidator("query", personalQuerySchema),
    async (c) => {
      const cityId = readCityId(c.req.valid("query"));
      const viewer = c.var.user;

      const officialLists = cityId
        ? await prisma.officialCityRankingList.findMany({
            where: { cityId },
            orderBy: { createdAt: "asc" },
          })
        : [];
      const officialIds = officialLists.map((list) => list.id);

      const [officialPersonalLists, customLists] = viewer
        ? await Promise.all([
            prisma.rankingList.findMany({
              where: {
                ownerId: viewer.id,
                listType: "official_city_connected",
                ...(officialIds.length
                  ? { linkedCityRankingListId: { in: officialIds } }
                  : {}),
              },
              orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
              include: {
                owner: {
                  select: {
                    id: true,
                    handle: true,
                    displayName: true,
                    avatarUrl: true,
                  },
                },
                _count: { select: { entries: true } },
              },
            }),
            prisma.rankingList.findMany({
              where: { ownerId: viewer.id, listType: "custom_personal" },
              orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
              include: {
                owner: {
                  select: {
                    id: true,
                    handle: true,
                    displayName: true,
                    avatarUrl: true,
                  },
                },
                _count: { select: { entries: true } },
              },
            }),
          ])
        : [[], []];

      const personalByOfficial = new Map(
        officialPersonalLists.map((list) => [
          list.linkedCityRankingListId,
          list,
        ]),
      );

      return c.json({
        cityId: cityId ?? null,
        officialSuggestions: sortFeaturedLists(officialLists).map((list) => {
          const personal = personalByOfficial.get(list.id);
          return {
            officialList: list,
            userListId: personal?.id ?? null,
            entryCount: personal?._count.entries ?? 0,
            status: personal ? "started" : "not_started",
          };
        }),
        officialPersonalLists,
        customLists,
      });
    },
  )
  .get(
    "/quick-vote",
    optionalAuth,
    zValidator("query", quickVoteQuerySchema),
    async (c) => {
      const q = c.req.valid("query");
      const cityId = readCityId(q);
      const listId = q.list_id ?? q.listId;
      if (!cityId || !listId) {
        throw HttpError.badRequest("cityId and listId are required");
      }

      const list = await prisma.officialCityRankingList.findUnique({
        where: { id: listId },
        include: { city: true },
      });
      if (!list || list.cityId !== cityId) {
        throw HttpError.notFound("Official city ranking not found");
      }

      const candidates = await quickVoteCandidates(cityId, listId);
      const matchups = buildMatchups(candidates, q.count, list.category);
      return c.json({ list, matchups });
    },
  )
  .post(
    "/quick-vote",
    requireAuth,
    zValidator("json", quickVoteBodySchema),
    async (c) => {
      const me = currentUser(c);
      const body = c.req.valid("json");
      const list = await prisma.officialCityRankingList.findUnique({
        where: { id: body.listId },
        select: { id: true, cityId: true },
      });
      if (!list || list.cityId !== body.cityId) {
        throw HttpError.notFound("Official city ranking not found");
      }

      const membership = await prisma.userCityMembership.upsert({
        where: { userId_cityId: { userId: me.id, cityId: body.cityId } },
        update: { role: "participant" },
        create: {
          userId: me.id,
          cityId: body.cityId,
          role: "participant",
          isHomeCity: false,
          trustWeight: 1,
        },
        select: { trustWeight: true },
      });

      await prisma.pairwiseVote.createMany({
        data: body.votes.map((vote) => {
          if (
            vote.selectedObjectId &&
            vote.selectedObjectId !== vote.objectAId &&
            vote.selectedObjectId !== vote.objectBId
          ) {
            throw HttpError.badRequest(
              "selectedObjectId must be one of the matchup objects",
            );
          }
          return {
            userId: me.id,
            cityId: body.cityId,
            officialCityRankingListId: body.listId,
            objectAId: vote.objectAId,
            objectBId: vote.objectBId,
            selectedObjectId: vote.skipped ? null : (vote.selectedObjectId ?? null),
            skipped: vote.skipped,
            contextPrompt: vote.contextPrompt,
            trustWeightAtVoteTime: membership.trustWeight,
          };
        }),
      });

      await recalculateCityRankingList(body.listId);
      return c.json({ ok: true });
    },
  );

function readCityId(q: { city_id?: string; cityId?: string }) {
  return q.city_id ?? q.cityId ?? null;
}

function sortFeaturedLists<T extends { category: string }>(lists: T[]): T[] {
  const order = ["places_to_go", "restaurant", "cafe"];
  return lists
    .slice()
    .sort(
      (a, b) =>
        order.indexOf(a.category) - order.indexOf(b.category) ||
        a.category.localeCompare(b.category),
    );
}

async function quickVoteCandidates(cityId: string, listId: string) {
  const ranked = await prisma.cityRankingEntry.findMany({
    where: { cityRankingListId: listId },
    orderBy: { rank: "asc" },
    include: { object: true },
  });
  const rankedObjects = ranked.map((entry) => entry.object);
  const fallback = await prisma.object.findMany({
    where: { cityId },
    orderBy: [{ title: "asc" }],
    take: 20,
  });

  const seen = new Set<string>();
  return [...rankedObjects, ...fallback].filter((object) => {
    if (seen.has(object.id)) return false;
    seen.add(object.id);
    return true;
  });
}

function buildMatchups(
  candidates: Awaited<ReturnType<typeof quickVoteCandidates>>,
  count: number,
  category: string,
) {
  if (candidates.length < 2) return [];
  const prompt = promptForCategory(category);
  const matchups = [];
  for (let i = 0; i < count; i += 1) {
    const a = candidates[i % candidates.length]!;
    const b = candidates[(i + 1) % candidates.length]!;
    if (a.id === b.id) continue;
    matchups.push({ objectA: a, objectB: b, contextPrompt: prompt });
  }
  return matchups;
}

function promptForCategory(category: string) {
  switch (category) {
    case "cafe":
      return "Which café would you recommend first?";
    case "restaurant":
      return "Which restaurant would you recommend first?";
    case "places_to_go":
      return "Which place would you recommend first?";
    default:
      return "Which place would you recommend first?";
  }
}
