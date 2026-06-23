import { randomBytes } from "node:crypto";

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { currentUser, requireAuth, type AuthVariables } from "../auth/middleware.js";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { HttpError } from "../http/errors.js";
import { encryptToken } from "../lib/tokenCrypto.js";
import {
  createPkceChallenge,
  createPkceVerifier,
  createSpotifyAuthUrl,
  exchangeSpotifyCode,
  fetchSpotifyProfile,
  spotifyConfigured,
  spotifyScopes,
} from "../lib/spotify.js";

const startSchema = z.object({
  redirectUri: z.string().min(1).max(500),
});

const completeSchema = z.object({
  code: z.string().min(1).max(10_000),
  state: z.string().min(16).max(200),
});

export const connectedAccountsRouter = new Hono<{ Variables: AuthVariables }>()
  .get("/", requireAuth, async (c) => {
    const me = currentUser(c);
    const accounts = await prisma.connectedAccount.findMany({
      where: { userId: me.id, disconnectedAt: null },
      orderBy: { createdAt: "asc" },
    });
    return c.json({
      accounts: accounts.map((account) => ({
        id: account.id,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
        displayName: account.displayName,
        email: account.email,
        avatarUrl: account.avatarUrl,
        market: account.market,
        scopes: account.scopes,
        connectedAt: account.createdAt,
      })),
      spotifyConfigured: spotifyConfigured(),
    });
  })
  .post("/spotify/start", requireAuth, zValidator("json", startSchema), async (c) => {
    if (!spotifyConfigured()) {
      throw HttpError.serviceUnavailable("Spotify is not configured");
    }
    const me = currentUser(c);
    const { redirectUri } = c.req.valid("json");
    const state = randomBytes(32).toString("base64url");
    const codeVerifier = createPkceVerifier();
    const codeChallenge = createPkceChallenge(codeVerifier);
    const expiresAt = new Date(
      Date.now() + env.OAUTH_STATE_TTL_MINUTES * 60 * 1000,
    );

    await prisma.oAuthState.create({
      data: {
        state,
        provider: "spotify",
        userId: me.id,
        codeVerifier,
        redirectUri,
        expiresAt,
      },
    });

    return c.json({
      authUrl: createSpotifyAuthUrl({ state, redirectUri, codeChallenge }),
      state,
      expiresAt,
      scopes: spotifyScopes(),
    });
  })
  .post(
    "/spotify/complete",
    requireAuth,
    zValidator("json", completeSchema),
    async (c) => {
      const me = currentUser(c);
      const { code, state } = c.req.valid("json");
      const saved = await prisma.oAuthState.findUnique({ where: { state } });
      if (!saved || saved.provider !== "spotify" || saved.userId !== me.id) {
        throw HttpError.badRequest("Invalid Spotify connection state");
      }
      await prisma.oAuthState.delete({ where: { state } }).catch(() => undefined);
      if (saved.expiresAt < new Date()) {
        throw HttpError.badRequest("Spotify connection expired. Try again.");
      }

      const tokens = await exchangeSpotifyCode({
        code,
        redirectUri: saved.redirectUri,
        codeVerifier: saved.codeVerifier,
      });
      const profile = await fetchSpotifyProfile(tokens.access_token!);
      if (!profile.id) throw HttpError.badRequest("Spotify profile is missing an id");

      const accessTokenExpiresAt = new Date(
        Date.now() + (tokens.expires_in ?? 3600) * 1000,
      );
      const avatarUrl =
        [...(profile.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ??
        null;
      const scopes = (tokens.scope ?? spotifyScopes().join(" "))
        .split(/\s+/)
        .map((scope) => scope.trim())
        .filter(Boolean);

      const account = await prisma.connectedAccount.upsert({
        where: {
          userId_provider: { userId: me.id, provider: "spotify" },
        },
        create: {
          userId: me.id,
          provider: "spotify",
          providerAccountId: profile.id,
          displayName: profile.display_name ?? null,
          email: profile.email?.toLowerCase() ?? null,
          avatarUrl,
          market: profile.country ?? null,
          scopes,
          encryptedAccessToken: encryptToken(tokens.access_token!),
          encryptedRefreshToken: tokens.refresh_token
            ? encryptToken(tokens.refresh_token)
            : null,
          accessTokenExpiresAt,
          rawProfile: profile as unknown as Prisma.InputJsonObject,
        },
        update: {
          providerAccountId: profile.id,
          displayName: profile.display_name ?? null,
          email: profile.email?.toLowerCase() ?? null,
          avatarUrl,
          market: profile.country ?? null,
          scopes,
          encryptedAccessToken: encryptToken(tokens.access_token!),
          encryptedRefreshToken: tokens.refresh_token
            ? encryptToken(tokens.refresh_token)
            : undefined,
          accessTokenExpiresAt,
          rawProfile: profile as unknown as Prisma.InputJsonObject,
          disconnectedAt: null,
        },
      }).catch((err: unknown) => {
        throw HttpError.conflict(
          "That Spotify account is already connected to another Zoe account",
          err,
        );
      });

      return c.json({
        account: {
          id: account.id,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          displayName: account.displayName,
          email: account.email,
          avatarUrl: account.avatarUrl,
          market: account.market,
          scopes: account.scopes,
          connectedAt: account.createdAt,
        },
      });
    },
  )
  .delete("/spotify", requireAuth, async (c) => {
    const me = currentUser(c);
    await prisma.connectedAccount.updateMany({
      where: { userId: me.id, provider: "spotify", disconnectedAt: null },
      data: {
        disconnectedAt: new Date(),
        encryptedAccessToken: null,
        encryptedRefreshToken: null,
        accessTokenExpiresAt: null,
        scopes: [],
      },
    });
    return c.json({ ok: true });
  });
