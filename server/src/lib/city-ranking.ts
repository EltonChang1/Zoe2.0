import type { PrismaClient } from "@prisma/client";

const USER_INFLUENCE_BUDGET = 100;
const CONFIDENCE_THRESHOLD = 25;
const QUICK_VOTE_POINTS = 10;

type ScoreBucket = {
  objectId: string;
  rawPoints: number;
  userIds: Set<string>;
};

type RankedScore = {
  objectId: string;
  rank: number;
  previousRank: number | null;
  citytasteScore: number;
  rawRankPoints: number;
  confidenceMultiplier: number;
  recencyMultiplier: number;
  localRankersCount: number;
  movement: "up" | "down" | "new" | "stable";
  movementDelta: number | null;
  tagsSummary: string[];
};

/**
 * Rebuild one official city ranking from the canonical sources:
 * official city-connected personal lists + lower-weight pairwise votes.
 *
 * Personal list edits replace a user's contribution naturally because we read
 * the user's current list entries every time instead of appending vote rows.
 */
export async function recalculateCityRankingList(
  officialListId: string,
  db?: PrismaClient,
) {
  const prisma = db ?? (await defaultPrisma());
  const official = await prisma.officialCityRankingList.findUnique({
    where: { id: officialListId },
    select: { id: true, cityId: true },
  });
  if (!official) return null;

  const [personalLists, pairwiseVotes, previousEntries] = await Promise.all([
    prisma.rankingList.findMany({
      where: {
        linkedCityRankingListId: official.id,
        listType: "official_city_connected",
        countsTowardCityRanking: true,
      },
      include: {
        owner: {
          select: {
            id: true,
            cityMemberships: {
              where: { cityId: official.cityId },
              select: { trustWeight: true },
              take: 1,
            },
          },
        },
        entries: { orderBy: { rank: "asc" }, select: { objectId: true } },
      },
    }),
    prisma.pairwiseVote.findMany({
      where: {
        officialCityRankingListId: official.id,
        skipped: false,
        selectedObjectId: { not: null },
      },
      select: {
        userId: true,
        selectedObjectId: true,
        trustWeightAtVoteTime: true,
      },
    }),
    prisma.cityRankingEntry.findMany({
      where: { cityRankingListId: official.id },
      select: { objectId: true, rank: true },
    }),
  ]);

  const buckets = new Map<string, ScoreBucket>();
  const touch = (objectId: string) => {
    let bucket = buckets.get(objectId);
    if (!bucket) {
      bucket = { objectId, rawPoints: 0, userIds: new Set() };
      buckets.set(objectId, bucket);
    }
    return bucket;
  };

  for (const list of personalLists) {
    const weights = influenceWeights(list.entries.length);
    const trustWeight = list.owner.cityMemberships[0]?.trustWeight ?? 1;
    list.entries.forEach((entry, index) => {
      const bucket = touch(entry.objectId);
      bucket.rawPoints += (weights[index] ?? 0) * trustWeight;
      bucket.userIds.add(list.owner.id);
    });
  }

  for (const vote of pairwiseVotes) {
    if (!vote.selectedObjectId) continue;
    const bucket = touch(vote.selectedObjectId);
    bucket.rawPoints += QUICK_VOTE_POINTS * vote.trustWeightAtVoteTime;
    bucket.userIds.add(vote.userId);
  }

  const objectIds = [...buckets.keys()];
  const objects = objectIds.length
    ? await prisma.object.findMany({
        where: { id: { in: objectIds } },
        select: { id: true, title: true, tags: true },
      })
    : [];
  const objectById = new Map(objects.map((object) => [object.id, object]));
  const previousRankByObject = new Map(
    previousEntries.map((entry) => [entry.objectId, entry.rank]),
  );

  const scored = [...buckets.values()].map((bucket) => {
    const localRankersCount = bucket.userIds.size;
    const confidenceMultiplier = Math.min(
      1,
      Math.sqrt(localRankersCount / CONFIDENCE_THRESHOLD),
    );
    const recencyMultiplier = 1;
    const adjusted =
      bucket.rawPoints * confidenceMultiplier * recencyMultiplier;
    return { bucket, adjusted, confidenceMultiplier, recencyMultiplier };
  });
  const maxAdjusted = Math.max(1, ...scored.map((row) => row.adjusted));

  const ranked: RankedScore[] = scored
    .map((row) => {
      const object = objectById.get(row.bucket.objectId);
      return {
        objectId: row.bucket.objectId,
        title: object?.title ?? row.bucket.objectId,
        citytasteScore: roundScore((row.adjusted / maxAdjusted) * 100),
        rawRankPoints: roundScore(row.bucket.rawPoints),
        confidenceMultiplier: roundScore(row.confidenceMultiplier, 4),
        recencyMultiplier: row.recencyMultiplier,
        localRankersCount: row.bucket.userIds.size,
        tagsSummary: (object?.tags ?? []).slice(0, 3),
      };
    })
    .sort((a, b) => {
      if (b.citytasteScore !== a.citytasteScore) {
        return b.citytasteScore - a.citytasteScore;
      }
      if (b.rawRankPoints !== a.rawRankPoints) {
        return b.rawRankPoints - a.rawRankPoints;
      }
      return a.title.localeCompare(b.title);
    })
    .map((row, index) => {
      const rank = index + 1;
      const previousRank = previousRankByObject.get(row.objectId) ?? null;
      const movement =
        previousRank == null
          ? "new"
          : previousRank > rank
            ? "up"
            : previousRank < rank
              ? "down"
              : "stable";
      return {
        objectId: row.objectId,
        rank,
        previousRank,
        citytasteScore: row.citytasteScore,
        rawRankPoints: row.rawRankPoints,
        confidenceMultiplier: row.confidenceMultiplier,
        recencyMultiplier: row.recencyMultiplier,
        localRankersCount: row.localRankersCount,
        movement,
        movementDelta:
          previousRank == null || previousRank === rank
            ? null
            : Math.abs(previousRank - rank),
        tagsSummary: row.tagsSummary,
      };
    });

  await prisma.$transaction(async (tx) => {
    await tx.cityRankingEntry.deleteMany({
      where: { cityRankingListId: official.id },
    });
    for (const row of ranked) {
      await tx.cityRankingEntry.create({
        data: {
          cityRankingListId: official.id,
          objectId: row.objectId,
          rank: row.rank,
          previousRank: row.previousRank,
          citytasteScore: row.citytasteScore,
          rawRankPoints: row.rawRankPoints,
          confidenceMultiplier: row.confidenceMultiplier,
          recencyMultiplier: row.recencyMultiplier,
          localRankersCount: row.localRankersCount,
          movement: row.movement,
          movementDelta: row.movementDelta,
          tagsSummary: row.tagsSummary,
        },
      });
    }
    await tx.officialCityRankingList.update({
      where: { id: official.id },
      data: {
        activeRankersCount: new Set([
          ...personalLists.map((list) => list.ownerId),
          ...pairwiseVotes.map((vote) => vote.userId),
        ]).size,
        lastRecalculatedAt: new Date(),
      },
    });
  });

  return ranked;
}

export async function recalculateLinkedCityRankingForUserList(
  listId: string,
  db?: PrismaClient,
) {
  const prisma = db ?? (await defaultPrisma());
  const list = await prisma.rankingList.findUnique({
    where: { id: listId },
    select: {
      linkedCityRankingListId: true,
      countsTowardCityRanking: true,
      listType: true,
    },
  });
  if (
    !list?.linkedCityRankingListId ||
    !list.countsTowardCityRanking ||
    list.listType !== "official_city_connected"
  ) {
    return null;
  }
  return recalculateCityRankingList(list.linkedCityRankingListId, prisma);
}

function influenceWeights(count: number): number[] {
  if (count <= 0) return [];
  const base = [35, 25, 18, 13, 9];
  const weights = Array.from({ length: count }, (_, index) => {
    if (index < base.length) return base[index]!;
    return Math.max(1, 9 - (index - base.length + 1));
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => (weight / total) * USER_INFLUENCE_BUDGET);
}

function roundScore(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

async function defaultPrisma() {
  const mod = await import("../db.js");
  return mod.prisma;
}
