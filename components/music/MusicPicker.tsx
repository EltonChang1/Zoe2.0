import { Image } from "expo-image";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon } from "@/components/ui/Icon";
import { Body, Display, Label, LabelCaps } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import {
  useObjectSearchQuery,
  useSpotifyMusicSearchQuery,
  useUpsertSpotifyMusic,
} from "@/lib/api";
import type {
  ApiObjectRecord,
  ApiSearchObjectHit,
  ApiSpotifyItem,
} from "@/lib/api/types";

type MusicSearchType = "all" | "album" | "track";

export function MusicPicker({
  label = "Search",
  title = "Find music",
  body,
  placeholder = "Search albums, songs, artists...",
  type = "all",
  limit = 8,
  picked,
  onPick,
}: {
  label?: string;
  title?: string;
  body?: string;
  placeholder?: string;
  type?: MusicSearchType;
  limit?: number;
  picked?: { id: string } | null;
  onPick: (hit: ApiSearchObjectHit) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectError, setSelectError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 220);

  const objectQuery = useObjectSearchQuery(debounced, { limit });
  const musicQuery = useSpotifyMusicSearchQuery(debounced, { type, limit });
  const upsert = useUpsertSpotifyMusic();

  const objects = (objectQuery.data?.objects ?? []).filter((hit) =>
    isMusicHit(hit, type),
  );
  const spotifyItems = musicQuery.data?.spotifyItems ?? [];
  const active = query.trim().length >= 2;
  const isFetching =
    active && (objectQuery.isFetching || musicQuery.isFetching);
  const hasResults = objects.length > 0 || spotifyItems.length > 0;

  const pickSpotify = async (hit: ApiSpotifyItem) => {
    const key = `${hit.itemType}:${hit.providerItemId}`;
    setSelectError(null);
    setPendingKey(key);
    try {
      const res = await upsert.mutateAsync({
        itemType: hit.itemType,
        providerItemId: hit.providerItemId,
      });
      onPick(objectToSearchHit(res.object));
    } catch (err) {
      setSelectError(
        err instanceof Error
          ? err.message
          : "Couldn't add this Spotify item. Try again in a moment.",
      );
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <View>
      <LabelCaps>{label}</LabelCaps>
      <Display className="mt-2 text-[32px] leading-[36px]">{title}</Display>
      {body ? (
        <Body className="mt-2 text-on-surface-variant">{body}</Body>
      ) : null}

      <View className="mt-6 border-b border-outline-variant/40 pb-3 flex-row items-center">
        <Icon name="search" size={20} color="#504446" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor="rgba(80,68,70,0.55)"
          autoFocus
          className="flex-1 ml-3 font-headline-italic text-on-surface text-[20px]"
          style={{ paddingVertical: 4 }}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {isFetching || upsert.isPending ? (
          <ActivityIndicator color="#55343B" />
        ) : null}
      </View>

      {query.trim().length < 2 ? (
        <Body className="mt-5 text-on-surface-variant">
          Type at least two characters to search Zoe and Spotify.
        </Body>
      ) : null}

      {(objectQuery.isError || musicQuery.isError) && active ? (
        <Body className="mt-5 text-rank-down">
          Music search hit a snag. Try a different phrase in a moment.
        </Body>
      ) : null}

      {selectError ? (
        <Body className="mt-5 text-rank-down">{selectError}</Body>
      ) : null}

      {active && !isFetching && !hasResults ? (
        <Body className="mt-5 text-on-surface-variant">
          No matches. Try the album, song, or artist name.
        </Body>
      ) : null}

      {objects.length > 0 ? (
        <ResultSection label="Zoe catalogue">
          {objects.map((hit) => (
            <ZoeMusicRow
              key={hit.id}
              hit={hit}
              selected={picked?.id === hit.id}
              onPress={() => onPick(hit)}
            />
          ))}
        </ResultSection>
      ) : null}

      {spotifyItems.length > 0 ? (
        <ResultSection label="Spotify" attribution="Metadata by Spotify">
          {spotifyItems.map((hit) => {
            const key = `${hit.itemType}:${hit.providerItemId}`;
            return (
              <SpotifyRow
                key={key}
                hit={hit}
                pending={pendingKey === key}
                onPress={() => pickSpotify(hit)}
              />
            );
          })}
        </ResultSection>
      ) : null}

      {musicQuery.data?.unavailable ? (
        <Label className="mt-5 text-[11px] text-on-surface-variant">
          Spotify is not configured on this server yet.
        </Label>
      ) : null}
    </View>
  );
}

function ResultSection({
  label,
  attribution,
  children,
}: {
  label: string;
  attribution?: string;
  children: ReactNode;
}) {
  return (
    <View className="mt-6">
      <View className="mb-2 flex-row items-baseline justify-between">
        <LabelCaps>{label}</LabelCaps>
        {attribution ? (
          <Label className="text-[10px] text-on-surface-variant">
            {attribution}
          </Label>
        ) : null}
      </View>
      <View className="gap-2">{children}</View>
    </View>
  );
}

function ZoeMusicRow({
  hit,
  selected,
  onPress,
}: {
  hit: ApiSearchObjectHit;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={cn(
        "flex-row items-center rounded-xl p-3 active:bg-surface-container-low",
        selected && "bg-surface-container-low",
      )}
    >
      <Artwork uri={hit.heroImage} />
      <View className="ml-3 flex-1">
        <Text
          className="font-headline text-on-surface text-[15px]"
          numberOfLines={1}
        >
          {hit.title}
        </Text>
        <Label className="mt-0.5 text-[11px]" numberOfLines={1}>
          {displayType(hit.type)}
          {hit.subtitle ? ` · ${hit.subtitle}` : ""}
        </Label>
      </View>
      <Icon name="chevron-right" size={20} color="#827475" />
    </Pressable>
  );
}

function SpotifyRow({
  hit,
  pending,
  onPress,
}: {
  hit: ApiSpotifyItem;
  pending: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      className="flex-row items-center rounded-xl p-3 border border-outline-variant/25 active:bg-surface-container-low"
    >
      <Artwork uri={hit.artworkUrl} />
      <View className="ml-3 flex-1">
        <Text
          className="font-headline text-on-surface text-[15px]"
          numberOfLines={1}
        >
          {hit.title}
        </Text>
        <Label className="mt-0.5 text-[11px]" numberOfLines={1}>
          {displayType(hit.itemType)}
          {hit.subtitle ? ` · ${hit.subtitle}` : ""}
        </Label>
      </View>
      {pending ? (
        <ActivityIndicator size="small" color="#55343B" />
      ) : (
        <Icon name="library-music" size={20} color="#827475" />
      )}
    </Pressable>
  );
}

function Artwork({ uri }: { uri: string | null | undefined }) {
  return (
    <View
      style={{ width: 56, height: 56, borderRadius: 8 }}
      className="bg-surface-container-low items-center justify-center overflow-hidden"
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: 56, height: 56 }}
          contentFit="contain"
        />
      ) : (
        <Icon name="album" size={20} color="#B0A49F" />
      )}
    </View>
  );
}

function objectToSearchHit(object: ApiObjectRecord): ApiSearchObjectHit {
  return {
    id: object.id,
    type: object.type,
    title: object.title,
    subtitle: object.subtitle ?? null,
    city: object.city ?? null,
    heroImage: object.heroImage ?? null,
    rank: 0,
  };
}

function isMusicHit(hit: ApiSearchObjectHit, type: MusicSearchType) {
  if (type === "album") return hit.type === "album";
  if (type === "track") return hit.type === "track";
  return hit.type === "album" || hit.type === "track";
}

function displayType(type: string) {
  return type === "track" ? "song" : type;
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
