import { createHash, randomBytes } from "node:crypto";

import { env } from "../env.js";
import { HttpError } from "../http/errors.js";

const API_BASE = "https://api.spotify.com/v1";
const ACCOUNTS_BASE = "https://accounts.spotify.com";
const SPOTIFY_SCOPES = ["user-read-private"];

let appToken: { token: string; expiresAt: number } | null = null;
let retryAfterUntil = 0;
const searchCache = new Map<string, { expiresAt: number; value: SpotifySearchHit[] }>();

export type SpotifyItemType = "album" | "track";

export interface SpotifyImage {
  url: string;
  width?: number | null;
  height?: number | null;
}

export interface SpotifyArtist {
  id: string;
  name: string;
  uri?: string;
  external_urls?: { spotify?: string };
}

export interface SpotifyAlbum {
  id: string;
  name: string;
  uri: string;
  external_urls: { spotify?: string };
  images: SpotifyImage[];
  artists: SpotifyArtist[];
  release_date?: string;
  total_tracks?: number;
  album_type?: string;
  type: "album";
}

export interface SpotifyTrack {
  id: string;
  name: string;
  uri: string;
  external_urls: { spotify?: string };
  artists: SpotifyArtist[];
  album: SpotifyAlbum;
  duration_ms?: number;
  explicit?: boolean;
  type: "track";
}

export interface SpotifySearchHit {
  provider: "spotify";
  itemType: SpotifyItemType;
  providerItemId: string;
  title: string;
  subtitle: string | null;
  spotifyUri: string;
  webUrl: string;
  artworkUrl: string | null;
  artists: string[];
  albumName: string | null;
  albumProviderId: string | null;
  releaseDate: string | null;
  durationMs: number | null;
  explicit: boolean;
}

export interface SpotifyProfile {
  id: string;
  display_name?: string | null;
  email?: string | null;
  country?: string | null;
  images?: SpotifyImage[];
  product?: string;
  uri?: string;
}

export function spotifyConfigured() {
  return Boolean(env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET);
}

export function spotifyScopes() {
  return SPOTIFY_SCOPES;
}

export function createPkceVerifier() {
  return randomBytes(48).toString("base64url");
}

export function createPkceChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function createSpotifyAuthUrl(input: {
  state: string;
  redirectUri: string;
  codeChallenge: string;
}) {
  if (!env.SPOTIFY_CLIENT_ID) {
    throw HttpError.serviceUnavailable("Spotify is not configured");
  }
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env.SPOTIFY_CLIENT_ID,
    scope: SPOTIFY_SCOPES.join(" "),
    redirect_uri: input.redirectUri,
    state: input.state,
    code_challenge_method: "S256",
    code_challenge: input.codeChallenge,
    show_dialog: "false",
  });
  return `${ACCOUNTS_BASE}/authorize?${params.toString()}`;
}

export async function exchangeSpotifyCode(input: {
  code: string;
  redirectUri: string;
  codeVerifier: string;
}) {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) {
    throw HttpError.serviceUnavailable("Spotify is not configured");
  }

  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: input.redirectUri,
    client_id: env.SPOTIFY_CLIENT_ID,
    code_verifier: input.codeVerifier,
  });

  const res = await fetch(`${ACCOUNTS_BASE}/api/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`,
      ).toString("base64")}`,
    },
    body: params,
  });
  const data = await res.json().catch(() => null) as SpotifyTokenResponse | null;
  if (!res.ok || !data?.access_token) {
    throw HttpError.badRequest("Could not connect Spotify", data);
  }
  return data;
}

export async function fetchSpotifyProfile(accessToken: string): Promise<SpotifyProfile> {
  return spotifyFetch<SpotifyProfile>("/me", { accessToken });
}

export async function searchSpotifyCatalog(input: {
  query: string;
  type: "album" | "track" | "all";
  limit?: number;
  market?: string | null;
}): Promise<SpotifySearchHit[]> {
  const query = input.query.trim();
  if (!query || !spotifyConfigured()) return [];

  const key = JSON.stringify({
    q: query.toLowerCase(),
    type: input.type,
    limit: input.limit ?? 8,
    market: input.market ?? "US",
  });
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const types = input.type === "all" ? "album,track" : input.type;
  const params = new URLSearchParams({
    q: query,
    type: types,
    limit: String(input.limit ?? 8),
    market: input.market ?? "US",
  });
  const data = await spotifyFetch<SpotifySearchResponse>(`/search?${params.toString()}`);

  const hits = [
    ...(data.albums?.items ?? []).map(albumToHit),
    ...(data.tracks?.items ?? []).map(trackToHit),
  ].slice(0, input.limit ?? 8);
  searchCache.set(key, { expiresAt: Date.now() + 60_000, value: hits });
  return hits;
}

export async function fetchSpotifyCatalogItem(input: {
  itemType: SpotifyItemType;
  providerItemId: string;
  market?: string | null;
}): Promise<SpotifySearchHit> {
  const params = new URLSearchParams();
  if (input.market) params.set("market", input.market);
  const query = params.toString() ? `?${params.toString()}` : "";
  if (input.itemType === "album") {
    const album = await spotifyFetch<SpotifyAlbum>(
      `/albums/${encodeURIComponent(input.providerItemId)}${query}`,
    );
    return albumToHit(album);
  }
  const track = await spotifyFetch<SpotifyTrack>(
    `/tracks/${encodeURIComponent(input.providerItemId)}${query}`,
  );
  return trackToHit(track);
}

async function appAccessToken(): Promise<string> {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) {
    throw HttpError.serviceUnavailable("Spotify is not configured");
  }
  if (appToken && appToken.expiresAt - 30_000 > Date.now()) {
    return appToken.token;
  }

  const res = await fetch(`${ACCOUNTS_BASE}/api/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`,
      ).toString("base64")}`,
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });
  const data = await res.json().catch(() => null) as SpotifyTokenResponse | null;
  if (!res.ok || !data?.access_token) {
    throw HttpError.serviceUnavailable("Could not authenticate with Spotify", data);
  }
  appToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return appToken.token;
}

async function spotifyFetch<T>(
  path: string,
  opts: { accessToken?: string } = {},
): Promise<T> {
  if (Date.now() < retryAfterUntil) {
    throw HttpError.tooManyRequests("Spotify is rate-limited. Try again soon.");
  }
  const token = opts.accessToken ?? (await appAccessToken());
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 429) {
    const retryAfterSeconds = Number(res.headers.get("retry-after") ?? "5");
    retryAfterUntil = Date.now() + Math.max(1, retryAfterSeconds) * 1000;
    throw HttpError.tooManyRequests("Spotify is rate-limited. Try again soon.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw HttpError.serviceUnavailable("Spotify request failed", data);
  }
  return data as T;
}

function albumToHit(album: SpotifyAlbum): SpotifySearchHit {
  const artists = album.artists.map((a) => a.name).filter(Boolean);
  return {
    provider: "spotify",
    itemType: "album",
    providerItemId: album.id,
    title: album.name,
    subtitle: artists.join(", ") || null,
    spotifyUri: album.uri,
    webUrl: album.external_urls.spotify ?? `https://open.spotify.com/album/${album.id}`,
    artworkUrl: largestImage(album.images),
    artists,
    albumName: album.name,
    albumProviderId: album.id,
    releaseDate: album.release_date ?? null,
    durationMs: null,
    explicit: false,
  };
}

function trackToHit(track: SpotifyTrack): SpotifySearchHit {
  const artists = track.artists.map((a) => a.name).filter(Boolean);
  return {
    provider: "spotify",
    itemType: "track",
    providerItemId: track.id,
    title: track.name,
    subtitle: artists.join(", ") || track.album?.name || null,
    spotifyUri: track.uri,
    webUrl: track.external_urls.spotify ?? `https://open.spotify.com/track/${track.id}`,
    artworkUrl: largestImage(track.album?.images ?? []),
    artists,
    albumName: track.album?.name ?? null,
    albumProviderId: track.album?.id ?? null,
    releaseDate: track.album?.release_date ?? null,
    durationMs: track.duration_ms ?? null,
    explicit: Boolean(track.explicit),
  };
}

function largestImage(images: SpotifyImage[]) {
  return [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? null;
}

interface SpotifyTokenResponse {
  access_token?: string;
  token_type?: string;
  scope?: string;
  expires_in?: number;
  refresh_token?: string;
}

interface SpotifySearchResponse {
  albums?: { items?: SpotifyAlbum[] };
  tracks?: { items?: SpotifyTrack[] };
}
