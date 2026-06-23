import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { env } from "../env.js";

function key(): Buffer {
  const configured = env.OAUTH_TOKEN_ENCRYPTION_KEY;
  if (!configured) {
    return createHash("sha256")
      .update(`zoe-dev-oauth-key:${env.SESSION_TOKEN_PEPPER || "local"}`)
      .digest();
  }

  const b64 = Buffer.from(configured, "base64");
  if (b64.length === 32) return b64;

  const hex = Buffer.from(configured, "hex");
  if (hex.length === 32) return hex;

  return createHash("sha256").update(configured).digest();
}

export function encryptToken(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

export function decryptToken(value: string): string {
  const [version, ivRaw, tagRaw, encryptedRaw] = value.split(":");
  if (version !== "v1" || !ivRaw || !tagRaw || !encryptedRaw) {
    throw new Error("Unsupported encrypted token format");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(),
    Buffer.from(ivRaw, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedRaw, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
