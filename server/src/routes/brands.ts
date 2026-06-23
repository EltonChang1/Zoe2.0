import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { prisma } from "../db.js";
import { optionalAuth, type AuthVariables } from "../auth/middleware.js";
import { HttpError } from "../http/errors.js";
import {
  brandToApiBrand,
  searchFashionProducts,
  type FashionSort,
} from "../lib/fashion-products.js";

const brandListSchema = z.object({
  q: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(800).default(800),
});

const brandProductsSchema = z.object({
  sort: z
    .enum(["recommended", "newest", "price_low", "price_high"])
    .default("newest"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(40).default(40),
});

export const brandsRouter = new Hono<{ Variables: AuthVariables }>()
  .get("/", zValidator("query", brandListSchema), async (c) => {
    const { q, limit } = c.req.valid("query");
    const query = q?.trim();
    const brands = await prisma.brand.findMany({
      where: query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
              { domain: { contains: query, mode: "insensitive" } },
              { categoryFocus: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: [{ priority: "asc" }, { name: "asc" }],
      take: limit,
      include: {
        _count: {
          select: {
            productGroups: {
              where: { status: "published" },
            },
          },
        },
      },
    });

    return c.json({
      brands: brands.map(brandToApiBrand),
    });
  })
  .get("/:slug", optionalAuth, async (c) => {
    const slug = c.req.param("slug");
    const brand = await prisma.brand.findUnique({
      where: { slug },
      include: {
        feedSources: {
          orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }],
        },
        routeChecks: {
          orderBy: { checkedAt: "desc" },
          take: 1,
        },
        _count: {
          select: {
            productGroups: {
              where: { status: "published" },
            },
          },
        },
      },
    });

    if (!brand) throw HttpError.notFound("Brand not found");
    const viewer = c.var.user;
    if (viewer) {
      await prisma.userBrandSignal.create({
        data: {
          userId: viewer.id,
          brandId: brand.id,
          eventType: "brand_viewed",
          sourceScreen: "brand",
        },
      });
    }

    return c.json({ brand: brandToApiBrand(brand) });
  })
  .get("/:slug/products", zValidator("query", brandProductsSchema), async (c) => {
    const slug = c.req.param("slug");
    const brand = await prisma.brand.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!brand) throw HttpError.notFound("Brand not found");

    const { sort, cursor, limit } = c.req.valid("query");
    const result = await searchFashionProducts(prisma, {
      brand: slug,
      sort: sort as FashionSort,
      cursor,
      limit,
    });

    return c.json(result);
  });
