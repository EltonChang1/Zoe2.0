import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const inputPath = path.join(root, "PRD", "Zoe_Fashion_Brand_Routing_Seed.csv");
const outputPath = path.join(root, "data", "fashionBrandRoutes.ts");

const csvText = fs.readFileSync(inputPath, "utf8");

function parseCsv(text) {
  const rows = [];
  let row = [];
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

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function idFromSlug(slug) {
  return `brand_${slug.replace(/-/g, "_")}`;
}

function normalizeWebsite(url, domain) {
  if (url) return url;
  return domain ? `https://${domain}` : "";
}

const [headers, ...rawRows] = parseCsv(csvText);
const rows = rawRows.map((row) =>
  Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])),
);

const slugCounts = new Map();
const seeds = rows.map((row) => {
  const baseSlug = slugify(row.brand_name || row.domain || row.brand_id);
  const count = slugCounts.get(baseSlug) ?? 0;
  slugCounts.set(baseSlug, count + 1);
  const slug = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;

  return {
    id: idFromSlug(slug),
    seedId: row.brand_id,
    slug,
    name: row.brand_name,
    brandType: row.brand_type,
    categoryFocus: row.category_focus,
    priceTier: row.price_tier,
    primaryRegion: row.primary_region,
    websiteUrl: normalizeWebsite(row.official_site, row.domain),
    domain: row.domain,
    priority: row.priority,
    routeStrategy: row.route_strategy,
    verificationStatus: row.verification_status,
  };
});

const output = `// Generated from PRD/Zoe_Fashion_Brand_Routing_Seed.csv.
// Run \`node scripts/generate-fashion-brand-routes.mjs\` after editing the CSV.

export interface FashionBrandRouteSeed {
  id: string;
  seedId: string;
  slug: string;
  name: string;
  brandType: string;
  categoryFocus: string;
  priceTier: string;
  primaryRegion: string;
  websiteUrl: string;
  domain: string;
  priority: string;
  routeStrategy: string;
  verificationStatus: string;
}

export const fashionBrandRouteSeeds = ${JSON.stringify(seeds, null, 2)} satisfies FashionBrandRouteSeed[];
`;

fs.writeFileSync(outputPath, `${output}\n`);
console.log(`Wrote ${seeds.length} brand routes to ${outputPath}`);
