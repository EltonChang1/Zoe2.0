import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { HttpError } from "../http/errors.js";
import { isBlockedEitherWay } from "./moderation.js";

export const mentionedUserIdsSchema = z
  .array(z.string().min(1).max(80))
  .max(20)
  .default([]);

export const restaurantVisitSchema = z
  .object({
    visitedAt: z.string().max(80).optional(),
    companionUserIds: z.array(z.string().min(1).max(80)).max(20).default([]),
    dishes: z
      .array(
        z.object({
          name: z.string().min(1).max(80),
          note: z.string().max(280).optional(),
          recommended: z.boolean().default(false),
        }),
      )
      .max(12)
      .default([]),
    labels: z.array(z.string().min(1).max(40)).max(12).default([]),
    mealType: z
      .enum(["breakfast", "brunch", "lunch", "dinner", "dessert", "drinks", "other"])
      .optional(),
    priceTier: z.number().int().min(1).max(4).optional(),
    note: z.string().max(1000).optional(),
  })
  .optional();

export type RestaurantVisitInput = z.infer<typeof restaurantVisitSchema>;

type SocialTx = Prisma.TransactionClient;

type RestaurantObject = {
  id: string;
  type: string;
  primaryType?: string | null;
  externalTypes?: string[];
  metadata?: Prisma.JsonValue | null;
};

const FOOD_PLACE_TYPES = new Set([
  "restaurant",
  "cafe",
  "bar",
  "bakery",
  "food",
  "meal_delivery",
  "meal_takeaway",
  "night_club",
  "pizza_restaurant",
  "ramen_restaurant",
  "sushi_restaurant",
  "coffee_shop",
  "ice_cream_shop",
]);

export function isRestaurantLikeObject(object: RestaurantObject) {
  if (object.type === "restaurant" || object.type === "cafe" || object.type === "bar") {
    return true;
  }
  if (object.type !== "place") return false;
  const candidates = [
    object.primaryType,
    ...(object.externalTypes ?? []),
    ...metadataExternalTypes(object.metadata),
  ].filter(Boolean) as string[];
  return candidates.some((type) => FOOD_PLACE_TYPES.has(type));
}

export async function createPostMentions(input: {
  tx: SocialTx;
  postId: string;
  createdById: string;
  mentionedUserIds: string[];
}) {
  const ids = await resolveVisibleUserIds(input.tx, {
    viewerId: input.createdById,
    requestedIds: input.mentionedUserIds,
    dropViewer: true,
  });
  if (ids.length === 0) return [];
  await input.tx.postMention.createMany({
    data: ids.map((userId) => ({
      postId: input.postId,
      userId,
      createdById: input.createdById,
    })),
    skipDuplicates: true,
  });
  return ids;
}

export async function createRestaurantVisit(input: {
  tx: SocialTx;
  authorId: string;
  object: RestaurantObject;
  postId?: string;
  rankingEntryId?: string;
  restaurantVisit: NonNullable<RestaurantVisitInput>;
}) {
  if (!isRestaurantLikeObject(input.object)) {
    throw HttpError.badRequest("Restaurant visit details can only be added to restaurants, cafes, bars, or food places");
  }
  const normalized = normalizeRestaurantVisit(input.restaurantVisit);
  const companionUserIds = await resolveVisibleUserIds(input.tx, {
    viewerId: input.authorId,
    requestedIds: normalized.companionUserIds,
    dropViewer: true,
  });

  const visit = await input.tx.restaurantVisit.create({
    data: {
      authorId: input.authorId,
      objectId: input.object.id,
      postId: input.postId,
      rankingEntryId: input.rankingEntryId,
      visitedAt: normalized.visitedAt,
      mealType: normalized.mealType,
      priceTier: normalized.priceTier,
      note: normalized.note,
      labels: normalized.labels,
      companions:
        companionUserIds.length > 0
          ? {
              createMany: {
                data: companionUserIds.map((userId) => ({ userId })),
                skipDuplicates: true,
              },
            }
          : undefined,
      dishes:
        normalized.dishes.length > 0
          ? {
              createMany: {
                data: normalized.dishes,
              },
            }
          : undefined,
    },
  });

  return { visit, companionUserIds };
}

export async function readRestaurantObjectOrThrow(
  tx: SocialTx,
  objectId: string,
) {
  const object = await tx.object.findUnique({
    where: { id: objectId },
    select: {
      id: true,
      type: true,
      primaryType: true,
      externalTypes: true,
      metadata: true,
    },
  });
  if (!object) throw HttpError.notFound("Object not found");
  return object;
}

async function resolveVisibleUserIds(
  tx: SocialTx,
  input: {
    viewerId: string;
    requestedIds: string[];
    dropViewer: boolean;
  },
) {
  const ids = uniqueTrimmed(input.requestedIds).filter(
    (id) => !(input.dropViewer && id === input.viewerId),
  );
  if (ids.length === 0) return [];

  const users = await tx.user.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (users.length !== ids.length) {
    throw HttpError.badRequest("One or more tagged users could not be found");
  }

  for (const id of ids) {
    if (await isBlockedEitherWay(input.viewerId, id)) {
      throw HttpError.badRequest("One or more tagged users are unavailable");
    }
  }
  return ids;
}

function normalizeRestaurantVisit(input: NonNullable<RestaurantVisitInput>) {
  const labels = uniqueTrimmed(input.labels ?? [])
    .map((label) => label.replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 12);

  const seenDishes = new Set<string>();
  const dishes = (input.dishes ?? [])
    .map((dish) => ({
      name: dish.name.trim(),
      note: dish.note?.trim() || undefined,
      recommended: Boolean(dish.recommended),
    }))
    .filter((dish) => {
      const key = dish.name.toLowerCase();
      if (!dish.name || seenDishes.has(key)) return false;
      seenDishes.add(key);
      return true;
    });

  const visitedAt = input.visitedAt ? new Date(input.visitedAt) : undefined;
  if (visitedAt && Number.isNaN(visitedAt.getTime())) {
    throw HttpError.badRequest("visitedAt must be a valid date");
  }

  return {
    visitedAt,
    companionUserIds: input.companionUserIds ?? [],
    dishes,
    labels,
    mealType: input.mealType,
    priceTier: input.priceTier,
    note: input.note?.trim() || undefined,
  };
}

function uniqueTrimmed(values: string[]) {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter(Boolean)),
  );
}

function metadataExternalTypes(metadata: Prisma.JsonValue | null | undefined) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return [];
  }
  const externalTypes = metadata.externalTypes;
  const primaryType = metadata.primaryType;
  return [
    typeof primaryType === "string" ? primaryType : null,
    ...(Array.isArray(externalTypes)
      ? externalTypes.filter((value): value is string => typeof value === "string")
      : []),
  ].filter(Boolean) as string[];
}
