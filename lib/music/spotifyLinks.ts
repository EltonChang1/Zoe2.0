import { Linking } from "react-native";

import type { ApiMusicProviderItem } from "@/lib/api/types";

type SpotifyLinkSource = {
  metadata?: Record<string, unknown> | null;
  musicProviderItems?: ApiMusicProviderItem[] | null;
};

export type SpotifyLinks = {
  uri: string | null;
  webUrl: string | null;
};

export function getSpotifyLinks(source: SpotifyLinkSource | null | undefined) {
  const providerItem = source?.musicProviderItems?.find(
    (item) => item.provider === "spotify",
  );
  const metadata = source?.metadata;
  return {
    uri:
      providerItem?.spotifyUri ??
      stringFromMetadata(metadata, "spotifyUri") ??
      null,
    webUrl:
      providerItem?.webUrl ??
      stringFromMetadata(metadata, "spotifyWebUrl") ??
      stringFromMetadata(metadata, "spotifyUrl") ??
      null,
  };
}

export function hasSpotifyLinks(source: SpotifyLinkSource | null | undefined) {
  const links = getSpotifyLinks(source);
  return Boolean(links.uri || links.webUrl);
}

export async function openSpotifyLinks(links: SpotifyLinks) {
  if (links.uri) {
    try {
      if (await Linking.canOpenURL(links.uri)) {
        await Linking.openURL(links.uri);
        return;
      }
    } catch {
      // Fall through to web URL.
    }
  }
  if (links.webUrl) {
    await Linking.openURL(links.webUrl);
  }
}

function stringFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
) {
  const value = metadata?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}
