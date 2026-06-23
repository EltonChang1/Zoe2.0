import { OAuth2Client } from "google-auth-library";
import { createRemoteJWKSet, jwtVerify } from "jose";

import { env } from "../env.js";
import { HttpError } from "../http/errors.js";

const googleClient = new OAuth2Client();
const appleJwks = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

export interface VerifiedSocialProfile {
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  rawProfile: Record<string, unknown>;
}

export async function verifyGoogleIdToken(
  idToken: string,
): Promise<VerifiedSocialProfile> {
  const audiences = env.GOOGLE_OAUTH_CLIENT_IDS;
  if (audiences.length === 0) {
    throw HttpError.serviceUnavailable("Google sign-in is not configured");
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: audiences,
  });
  const payload = ticket.getPayload();
  if (!payload?.sub) throw HttpError.unauthorized("Invalid Google token");

  const email = payload.email?.toLowerCase() ?? null;
  const emailVerified = Boolean(payload.email_verified);
  return {
    providerAccountId: payload.sub,
    email,
    emailVerified,
    displayName: payload.name ?? email?.split("@")[0] ?? null,
    avatarUrl: payload.picture ?? null,
    rawProfile: payload as unknown as Record<string, unknown>,
  };
}

export async function verifyAppleIdToken(
  idToken: string,
): Promise<VerifiedSocialProfile> {
  if (!env.APPLE_BUNDLE_ID) {
    throw HttpError.serviceUnavailable("Apple sign-in is not configured");
  }

  const result = await jwtVerify(idToken, appleJwks, {
    issuer: "https://appleid.apple.com",
    audience: env.APPLE_BUNDLE_ID,
  });
  const payload = result.payload;
  const sub = typeof payload.sub === "string" ? payload.sub : null;
  if (!sub) throw HttpError.unauthorized("Invalid Apple token");

  const email = typeof payload.email === "string"
    ? payload.email.toLowerCase()
    : null;
  const emailVerified =
    payload.email_verified === true || payload.email_verified === "true";

  return {
    providerAccountId: sub,
    email,
    emailVerified,
    displayName: null,
    avatarUrl: null,
    rawProfile: payload as Record<string, unknown>,
  };
}
