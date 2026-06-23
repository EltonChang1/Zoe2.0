import { Prisma, type ObjectType } from "@prisma/client";

import { env } from "../env.js";
import { HttpError } from "../http/errors.js";

const GOOGLE_PLACES_BASE = "https://places.googleapis.com/v1";

const AUTOCOMPLETE_FIELD_MASK = [
  "suggestions.placePrediction.placeId",
  "suggestions.placePrediction.text.text",
  "suggestions.placePrediction.structuredFormat.mainText.text",
  "suggestions.placePrediction.structuredFormat.secondaryText.text",
  "suggestions.placePrediction.types",
].join(",");

const TEXT_SEARCH_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.shortFormattedAddress",
  "places.primaryType",
  "places.types",
].join(",");

const DETAILS_FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "shortFormattedAddress",
  "addressComponents",
  "primaryType",
  "types",
  "googleMapsUri",
  "location",
].join(",");

const CAFE_TYPES = new Set([
  "bakery",
  "cafe",
  "cafeteria",
  "cat_cafe",
  "coffee_shop",
  "dog_cafe",
  "tea_house",
]);

const BAR_TYPES = new Set([
  "bar",
  "night_club",
  "pub",
  "wine_bar",
]);

const RESTAURANT_TYPES = new Set([
  "bar_and_grill",
  "breakfast_restaurant",
  "brunch_restaurant",
  "buffet_restaurant",
  "diner",
  "fast_food_restaurant",
  "fine_dining_restaurant",
  "food_court",
  "meal_delivery",
  "meal_takeaway",
  "restaurant",
]);

export type PlaceSearchType = "all" | "place" | "restaurant" | "cafe" | "bar";

export interface GooglePlaceHit {
  provider: "google";
  placeId: string;
  title: string;
  subtitle: string | null;
  type: ObjectType;
  primaryType: string | null;
  externalTypes: string[];
}

export interface NormalizedGooglePlace extends GooglePlaceHit {
  formattedAddress: string | null;
  shortFormattedAddress: string | null;
  city: string | null;
  neighborhood: string | null;
  googleMapsUri: string | null;
  location: { latitude: number; longitude: number } | null;
  metadata: Prisma.InputJsonObject;
}

interface AutocompleteResponse {
  suggestions?: Array<{
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
      types?: string[];
    };
  }>;
}

interface TextSearchResponse {
  places?: GooglePlace[];
}

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  addressComponents?: AddressComponent[];
  primaryType?: string;
  types?: string[];
  googleMapsUri?: string;
  location?: { latitude?: number; longitude?: number };
}

interface AddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

export function googlePlacesConfigured() {
  return Boolean(env.GOOGLE_MAPS_API_KEY);
}

export async function searchGooglePlaces(input: {
  query: string;
  cityName?: string | null;
  type?: PlaceSearchType;
  sessionToken?: string | null;
  limit?: number;
}): Promise<GooglePlaceHit[]> {
  if (!googlePlacesConfigured()) return [];

  const query = input.query.trim();
  if (!query) return [];

  const [autocomplete, textSearch] = await Promise.all([
    autocompletePlaces({
      query,
      type: input.type ?? "all",
      sessionToken: input.sessionToken ?? undefined,
    }),
    textSearchPlaces({
      query: withCityBias(query, input.cityName),
      type: input.type ?? "all",
    }),
  ]);

  return dedupePlaces([...autocomplete, ...textSearch]).slice(
    0,
    input.limit ?? 8,
  );
}

export async function fetchGooglePlaceDetails(input: {
  placeId: string;
  sessionToken?: string | null;
}): Promise<NormalizedGooglePlace> {
  if (!env.GOOGLE_MAPS_API_KEY) {
    throw HttpError.serviceUnavailable("Google Places is not configured");
  }

  const params = new URLSearchParams();
  if (input.sessionToken) params.set("sessionToken", input.sessionToken);
  const query = params.toString() ? `?${params.toString()}` : "";

  const place = await googleFetch<GooglePlace>(
    `${GOOGLE_PLACES_BASE}/places/${encodeURIComponent(input.placeId)}${query}`,
    {
      method: "GET",
      fieldMask: DETAILS_FIELD_MASK,
    },
  );

  return normalizeGooglePlace(place, input.placeId);
}

async function autocompletePlaces(input: {
  query: string;
  type: PlaceSearchType;
  sessionToken?: string;
}): Promise<GooglePlaceHit[]> {
  const body: Record<string, unknown> = {
    input: input.query,
    includeQueryPredictions: false,
  };
  if (input.sessionToken) body.sessionToken = input.sessionToken;

  const includedPrimaryTypes = primaryTypesFor(input.type);
  if (includedPrimaryTypes.length > 0) {
    body.includedPrimaryTypes = includedPrimaryTypes;
  }

  const data = await googleFetch<AutocompleteResponse>(
    `${GOOGLE_PLACES_BASE}/places:autocomplete`,
    {
      method: "POST",
      fieldMask: AUTOCOMPLETE_FIELD_MASK,
      body,
    },
  );

  return (data.suggestions ?? [])
    .map((suggestion) => suggestion.placePrediction)
    .filter((prediction): prediction is NonNullable<typeof prediction> =>
      Boolean(prediction?.placeId),
    )
    .map((prediction) => {
      const types = prediction.types ?? [];
      const primaryType = types[0] ?? null;
      return {
        provider: "google" as const,
        placeId: prediction.placeId!,
        title:
          prediction.structuredFormat?.mainText?.text ??
          prediction.text?.text ??
          "Google place",
        subtitle: prediction.structuredFormat?.secondaryText?.text ?? null,
        type: normalizeObjectType(primaryType, types),
        primaryType,
        externalTypes: types,
      };
    });
}

async function textSearchPlaces(input: {
  query: string;
  type: PlaceSearchType;
}): Promise<GooglePlaceHit[]> {
  const body: Record<string, unknown> = { textQuery: input.query };
  const includedType = textSearchTypeFor(input.type);
  if (includedType) body.includedType = includedType;

  const data = await googleFetch<TextSearchResponse>(
    `${GOOGLE_PLACES_BASE}/places:searchText`,
    {
      method: "POST",
      fieldMask: TEXT_SEARCH_FIELD_MASK,
      body,
    },
  );

  return (data.places ?? [])
    .filter((place) => Boolean(place.id))
    .map((place) => {
      const types = place.types ?? [];
      const primaryType = place.primaryType ?? types[0] ?? null;
      return {
        provider: "google" as const,
        placeId: place.id!,
        title: place.displayName?.text ?? "Google place",
        subtitle: place.shortFormattedAddress ?? place.formattedAddress ?? null,
        type: normalizeObjectType(primaryType, types),
        primaryType,
        externalTypes: types,
      };
    });
}

function normalizeGooglePlace(
  place: GooglePlace,
  fallbackPlaceId: string,
): NormalizedGooglePlace {
  const types = place.types ?? [];
  const primaryType = place.primaryType ?? types[0] ?? null;
  const address = readAddress(place.addressComponents ?? []);
  const location =
    typeof place.location?.latitude === "number" &&
    typeof place.location?.longitude === "number"
      ? {
          latitude: place.location.latitude,
          longitude: place.location.longitude,
        }
      : null;

  const metadata: Prisma.InputJsonObject = {
    source: "google_places",
    formattedAddress: place.formattedAddress ?? null,
    shortFormattedAddress: place.shortFormattedAddress ?? null,
    googleMapsUri: place.googleMapsUri ?? null,
    primaryType,
    externalTypes: types,
    location,
  };

  return {
    provider: "google",
    placeId: place.id ?? fallbackPlaceId,
    title: place.displayName?.text ?? "Google place",
    subtitle: place.shortFormattedAddress ?? place.formattedAddress ?? null,
    type: normalizeObjectType(primaryType, types),
    primaryType,
    externalTypes: types,
    formattedAddress: place.formattedAddress ?? null,
    shortFormattedAddress: place.shortFormattedAddress ?? null,
    city: address.city,
    neighborhood: address.neighborhood,
    googleMapsUri: place.googleMapsUri ?? null,
    location,
    metadata,
  };
}

async function googleFetch<T>(
  url: string,
  input: {
    method: "GET" | "POST";
    fieldMask: string;
    body?: unknown;
  },
): Promise<T> {
  if (!env.GOOGLE_MAPS_API_KEY) {
    throw HttpError.serviceUnavailable("Google Places is not configured");
  }

  const res = await fetch(url, {
    method: input.method,
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": env.GOOGLE_MAPS_API_KEY,
      "X-Goog-FieldMask": input.fieldMask,
    },
    body: input.body === undefined ? undefined : JSON.stringify(input.body),
  });

  if (!res.ok) {
    const details = await readGoogleError(res);
    if (res.status === 429) {
      throw HttpError.tooManyRequests("Google Places quota was exceeded");
    }
    throw HttpError.serviceUnavailable("Google Places request failed", details);
  }

  return (await res.json()) as T;
}

function normalizeObjectType(
  primaryType: string | null | undefined,
  types: string[],
): ObjectType {
  const all = new Set([primaryType, ...types].filter(Boolean) as string[]);
  if ([...all].some((type) => CAFE_TYPES.has(type))) return "cafe";
  if ([...all].some((type) => BAR_TYPES.has(type))) return "bar";
  if (
    [...all].some(
      (type) => RESTAURANT_TYPES.has(type) || type.endsWith("_restaurant"),
    )
  ) {
    return "restaurant";
  }
  return "place";
}

function primaryTypesFor(type: PlaceSearchType): string[] {
  switch (type) {
    case "cafe":
      return ["cafe", "coffee_shop", "tea_house", "bakery"];
    case "bar":
      return ["bar", "pub", "wine_bar", "night_club"];
    case "restaurant":
      return ["restaurant"];
    default:
      return [];
  }
}

function textSearchTypeFor(type: PlaceSearchType): string | null {
  switch (type) {
    case "cafe":
      return "cafe";
    case "bar":
      return "bar";
    case "restaurant":
      return "restaurant";
    default:
      return null;
  }
}

function readAddress(components: AddressComponent[]) {
  const city =
    findAddressComponent(components, "locality") ??
    findAddressComponent(components, "postal_town") ??
    findAddressComponent(components, "administrative_area_level_2");
  const neighborhood =
    findAddressComponent(components, "neighborhood") ??
    findAddressComponent(components, "sublocality") ??
    findAddressComponent(components, "sublocality_level_1");

  return { city, neighborhood };
}

function findAddressComponent(components: AddressComponent[], type: string) {
  return (
    components.find((component) => component.types?.includes(type))?.longText ??
    null
  );
}

function withCityBias(query: string, cityName?: string | null) {
  if (!cityName) return query;
  return query.toLowerCase().includes(cityName.toLowerCase())
    ? query
    : `${query} in ${cityName}`;
}

function dedupePlaces(places: GooglePlaceHit[]) {
  const seen = new Set<string>();
  const out: GooglePlaceHit[] = [];
  for (const place of places) {
    if (seen.has(place.placeId)) continue;
    seen.add(place.placeId);
    out.push(place);
  }
  return out;
}

async function readGoogleError(res: Response) {
  const text = await res.text().catch(() => "");
  if (!text) return { status: res.status, statusText: res.statusText };
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { status: res.status, body: text };
  }
}
