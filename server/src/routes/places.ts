import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { prisma } from "../db.js";
import { idParam } from "../http/validate.js";
import {
  fetchGooglePlaceDetails,
  googlePlacesConfigured,
  searchGooglePlaces,
  type PlaceSearchType,
} from "../lib/google-places.js";

const placeTypeSchema = z
  .enum(["all", "place", "restaurant", "cafe", "bar"])
  .default("all");

const searchSchema = z.object({
  q: z.string().min(1).max(120),
  cityId: idParam.optional(),
  type: placeTypeSchema,
  sessionToken: z.string().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(12).default(8),
});

const detailsSchema = z.object({
  placeId: z.string().min(1).max(200),
  sessionToken: z.string().min(1).max(120).optional(),
});

const upsertSchema = z.object({
  placeId: z.string().min(1).max(200),
  sessionToken: z.string().min(1).max(120).optional(),
  cityId: idParam.optional(),
});

export const placesRouter = new Hono()
  .get("/search", zValidator("query", searchSchema), async (c) => {
    const q = c.req.valid("query");
    const city = q.cityId
      ? await prisma.city.findUnique({
          where: { id: q.cityId },
          select: { name: true },
        })
      : null;

    const googlePlaces = await searchGooglePlaces({
      query: q.q,
      cityName: city?.name,
      type: q.type as PlaceSearchType,
      sessionToken: q.sessionToken,
      limit: q.limit,
    });

    return c.json({
      googlePlaces,
      attribution: "Powered by Google",
      unavailable: !googlePlacesConfigured(),
    });
  })
  .get("/details", zValidator("query", detailsSchema), async (c) => {
    const q = c.req.valid("query");
    const place = await fetchGooglePlaceDetails({
      placeId: q.placeId,
      sessionToken: q.sessionToken,
    });
    return c.json({ place, attribution: "Powered by Google" });
  })
  .post("/upsert", zValidator("json", upsertSchema), async (c) => {
    const body = c.req.valid("json");
    const place = await fetchGooglePlaceDetails({
      placeId: body.placeId,
      sessionToken: body.sessionToken,
    });

    const cityId = body.cityId ?? (await resolveCityId(place.city));
    const object = await prisma.object.upsert({
      where: {
        externalProvider_externalPlaceId: {
          externalProvider: "google",
          externalPlaceId: place.placeId,
        },
      },
      create: {
        type: place.type,
        title: place.title,
        subtitle: place.subtitle,
        city: place.city,
        cityId,
        neighborhood: place.neighborhood,
        tags: tagsForPlace(place.externalTypes),
        shortDescriptor: descriptorForPlace(place),
        metadata: place.metadata,
        externalProvider: "google",
        externalPlaceId: place.placeId,
        externalPlaceIdRefreshedAt: new Date(),
        primaryType: place.primaryType,
        externalTypes: place.externalTypes,
        latitude: place.location?.latitude,
        longitude: place.location?.longitude,
      },
      update: {
        type: place.type,
        title: place.title,
        subtitle: place.subtitle,
        city: place.city,
        cityId,
        neighborhood: place.neighborhood,
        metadata: place.metadata,
        externalPlaceIdRefreshedAt: new Date(),
        primaryType: place.primaryType,
        externalTypes: place.externalTypes,
        latitude: place.location?.latitude,
        longitude: place.location?.longitude,
      },
    });

    return c.json({ object, place, attribution: "Powered by Google" });
  });

async function resolveCityId(city: string | null) {
  if (!city) return null;
  const match = await prisma.city.findFirst({
    where: { name: { equals: city, mode: "insensitive" } },
    select: { id: true },
  });
  return match?.id ?? null;
}

function tagsForPlace(types: string[]) {
  return types
    .filter((type) => !["establishment", "point_of_interest"].includes(type))
    .slice(0, 8)
    .map((type) => type.replace(/_/g, "-"));
}

function descriptorForPlace(place: {
  formattedAddress: string | null;
  shortFormattedAddress: string | null;
}) {
  return place.shortFormattedAddress ?? place.formattedAddress ?? undefined;
}
