import type { ObjectType, Post, Prisma } from "@prisma/client";

export const SUGGESTED_SEARCH_PROMPTS = [
  "best cafés near me",
  "date night restaurants",
  "albums my friends rank high",
  "quiet cafés to work",
  "perfumes similar to Blanche",
  "restaurants saved by people I follow",
];

const CATEGORY_ALIASES: Array<{ category: string; terms: string[] }> = [
  { category: "cafe", terms: ["cafe", "cafes", "café", "cafés", "coffee", "matcha", "study"] },
  { category: "restaurant", terms: ["restaurant", "restaurants", "dinner", "lunch", "date night", "brunch", "food"] },
  { category: "bar", terms: ["bar", "bars", "drinks", "cocktail", "cocktails"] },
  { category: "perfume", terms: ["perfume", "fragrance", "scent", "blanche", "delina"] },
  { category: "album", terms: ["album", "albums", "music", "song", "songs", "track", "tracks"] },
  { category: "fashion", terms: ["fashion", "outfit", "style", "shoes", "sneakers"] },
];

export function normalizeSearchQuery(query: string) {
  return query.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 80);
}

export function inferSearchCategory(query: string): string | null {
  const normalized = normalizeSearchQuery(query);
  for (const entry of CATEGORY_ALIASES) {
    if (entry.terms.some((term) => normalized.includes(term))) {
      return entry.category;
    }
  }
  return null;
}

export function categoryToObjectTypes(category: string | null | undefined): ObjectType[] {
  switch (category) {
    case "cafe":
      return ["cafe"];
    case "restaurant":
      return ["restaurant", "place"];
    case "bar":
      return ["bar"];
    case "perfume":
      return ["perfume", "product"];
    case "album":
      return ["album", "track"];
    case "fashion":
      return ["fashion", "sneaker", "product"];
    default:
      return [];
  }
}

export async function rememberSearch(
  tx: { recentSearch: Prisma.TransactionClient["recentSearch"] },
  input: {
    userId: string | undefined;
    query: string;
    resultType?: string | null;
    resultId?: string | null;
  },
) {
  if (!input.userId) return;
  const normalizedQuery = normalizeSearchQuery(input.query);
  if (normalizedQuery.length < 2) return;

  await tx.recentSearch.upsert({
    where: {
      userId_normalizedQuery: {
        userId: input.userId,
        normalizedQuery,
      },
    },
    create: {
      userId: input.userId,
      query: input.query.trim().slice(0, 80),
      normalizedQuery,
      inferredCategory: inferSearchCategory(input.query),
      lastResultType: input.resultType ?? null,
      lastResultId: input.resultId ?? null,
    },
    update: {
      query: input.query.trim().slice(0, 80),
      inferredCategory: inferSearchCategory(input.query),
      lastResultType: input.resultType ?? undefined,
      lastResultId: input.resultId ?? undefined,
      hits: { increment: 1 },
    },
  });
}

export function explainPost(
  post: Post & {
    object: { title: string; city: string | null; cityId: string | null; type: ObjectType; tags: string[] } | null;
    rankingList: { title: string; category: string } | null;
    _count?: { saves: number; likes: number; comments: number };
  },
  context: {
    cityId?: string | null;
    followedAuthorIds: Set<string>;
    savedObjectIds: Set<string>;
    recentTerms: string[];
    interestTopics: string[];
  },
) {
  const haystack = [
    post.headline,
    post.caption,
    post.object?.title,
    post.object?.city,
    post.object?.type,
    ...(post.tags ?? []),
    ...(post.object?.tags ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (post.objectId && context.savedObjectIds.has(post.objectId)) {
    return "Saved by you";
  }
  if (post.object?.city && post.object.cityId === context.cityId) {
    return `Popular in ${post.object.city}`;
  }
  if (context.followedAuthorIds.has(post.authorId)) {
    return "Ranked by people you follow";
  }
  const recent = context.recentTerms.find((term) => term && haystack.includes(term));
  if (recent) {
    return `Because you searched ${recent}`;
  }
  const topic = context.interestTopics.find((term) => term && haystack.includes(term.toLowerCase()));
  if (topic) {
    return `Because you like ${topic}`;
  }
  if ((post._count?.saves ?? 0) >= 2) {
    return "Saved by the Zoe circle";
  }
  return post.rankingRank ? "Fresh ranking movement" : "New on Zoe";
}
