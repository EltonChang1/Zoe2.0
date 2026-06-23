import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import { prisma } from "../db.js";
import { optionalAuth, type AuthVariables } from "../auth/middleware.js";
import { HttpError } from "../http/errors.js";
import { fetchFashionProduct } from "../lib/fashion-products.js";

const outboundClickSchema = z.object({
  brandId: z.string().optional(),
  productId: z.string().optional(),
  query: z.string().max(80).optional(),
  sourceScreen: z.string().max(80).optional(),
});

export const productsRouter = new Hono<{ Variables: AuthVariables }>()
  .get("/:id", optionalAuth, async (c) => {
    const id = c.req.param("id");
    const product = await fetchFashionProduct(prisma, id);
    if (!product) throw HttpError.notFound("Product not found");

    const viewer = c.var.user;
    if (viewer) {
      await prisma.userBrandSignal.create({
        data: {
          userId: viewer.id,
          brandId: product.brandId,
          productGroupId: product.id,
          eventType: "product_viewed",
          sourceScreen: "product",
        },
      });
    }

    return c.json({ product });
  });

export const outboundClicksRouter = new Hono<{ Variables: AuthVariables }>()
  .post("/", optionalAuth, zValidator("json", outboundClickSchema), async (c) => {
    const viewer = c.var.user;
    const body = c.req.valid("json");

    await prisma.userBrandSignal.create({
      data: {
        userId: viewer?.id,
        brandId: body.brandId,
        productGroupId: body.productId,
        eventType: "outbound_clicked",
        query: body.query,
        sourceScreen: body.sourceScreen,
      },
    });

    return c.json({ ok: true });
  });
