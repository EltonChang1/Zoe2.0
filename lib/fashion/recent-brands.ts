const RECENT_BRAND_STORAGE_KEY = "zoe.recentBrandSlugs";
const RECENT_BRAND_LIMIT = 8;

export function readRecentBrandSlugs(): string[] {
  if (typeof localStorage === "undefined") return [];

  try {
    const rawValue = localStorage.getItem(RECENT_BRAND_STORAGE_KEY);
    const parsed = rawValue ? JSON.parse(rawValue) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function rememberRecentBrand(slug: string) {
  if (typeof localStorage === "undefined" || !slug) return;

  const nextSlugs = [
    slug,
    ...readRecentBrandSlugs().filter((item) => item !== slug),
  ].slice(0, RECENT_BRAND_LIMIT);

  try {
    localStorage.setItem(RECENT_BRAND_STORAGE_KEY, JSON.stringify(nextSlugs));
  } catch {
    // Browsing history is a nice-to-have signal; private mode should not break brand pages.
  }
}
