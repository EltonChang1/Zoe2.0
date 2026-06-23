import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";

interface BrandSeedRow {
  brand_id: string;
  brand_name: string;
  brand_type: string;
  category_focus: string;
  price_tier: string;
  primary_region: string;
  official_site: string;
  domain: string;
  priority: string;
  route_strategy: string;
  verification_status: string;
}

export async function importFashionBrands(prisma: PrismaClient) {
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const csvPath = path.resolve(
    dirname,
    "..",
    "..",
    "PRD",
    "Zoe_Fashion_Brand_Routing_Seed.csv",
  );
  const csvText = await fs.readFile(csvPath, "utf8");
  const [headers, ...rawRows] = parseCsv(csvText);
  if (!headers) throw new Error("Fashion brand seed CSV is empty.");

  const rows = rawRows.map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])),
  ) as unknown as BrandSeedRow[];

  const slugCounts = new Map<string, number>();
  let imported = 0;

  for (const row of rows) {
    const baseSlug = slugify(row.brand_name || row.domain || row.brand_id);
    const count = slugCounts.get(baseSlug) ?? 0;
    slugCounts.set(baseSlug, count + 1);
    const generatedSlug = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;
    const id = `brand_${generatedSlug.replace(/-/g, "_")}`;
    const officialSite = normalizeWebsite(row.official_site, row.domain);

    const brand = await prisma.brand.upsert({
      where: { seedId: row.brand_id },
      update: {
        name: row.brand_name,
        brandType: row.brand_type,
        categoryFocus: row.category_focus,
        priceTier: row.price_tier,
        primaryRegion: row.primary_region,
        officialSite,
        domain: normalizeDomain(row.domain),
        priority: row.priority,
        routeStrategy: row.route_strategy,
        verificationStatus:
          row.verification_status || "seed_unverified_verify_before_integration",
      },
      create: {
        id,
        seedId: row.brand_id,
        slug: generatedSlug,
        name: row.brand_name,
        brandType: row.brand_type,
        categoryFocus: row.category_focus,
        priceTier: row.price_tier,
        primaryRegion: row.primary_region,
        officialSite,
        domain: normalizeDomain(row.domain),
        priority: row.priority,
        routeStrategy: row.route_strategy,
        verificationStatus:
          row.verification_status || "seed_unverified_verify_before_integration",
      },
    });

    await prisma.brandFeedSource.upsert({
      where: {
        brandId_sourceType_sourceName: {
          brandId: brand.id,
          sourceType: "outbound_only",
          sourceName: "Official website route",
        },
      },
      update: {
        feedUrl: officialSite,
        approvalStatus: "outbound_only",
        feedRightsStatus: "pending_review",
      },
      create: {
        brandId: brand.id,
        sourceType: "outbound_only",
        sourceName: "Official website route",
        feedUrl: officialSite,
        approvalStatus: "outbound_only",
        feedRightsStatus: "pending_review",
        refreshFrequency: "on_demand",
      },
    });

    imported += 1;
  }

  return { imported };
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }

  return rows.filter((item) => item.length > 1 || item[0]);
}

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function normalizeWebsite(url: string, domain: string) {
  const trimmed = url.trim();
  if (trimmed) return trimmed;
  const normalizedDomain = normalizeDomain(domain);
  return normalizedDomain ? `https://${normalizedDomain}` : null;
}

function normalizeDomain(domain: string) {
  return domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/g, "");
}
