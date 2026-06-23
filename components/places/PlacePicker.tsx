import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon } from "@/components/ui/Icon";
import {
  Body,
  Display,
  Label,
  LabelCaps,
} from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import {
  useGooglePlaceSearchQuery,
  useObjectSearchQuery,
  useUpsertGooglePlace,
} from "@/lib/api";
import { displayObjectType } from "@/lib/objects/display";
import type {
  ApiGooglePlaceHit,
  ApiObjectRecord,
  ApiSearchObjectHit,
} from "@/lib/api/types";

type PlaceSearchType = "all" | "place" | "restaurant" | "cafe" | "bar";

export function PlacePicker({
  label = "Search",
  title = "Find a place",
  body,
  placeholder = "Search restaurants, cafés, bars, spots…",
  cityId,
  type = "all",
  limit = 8,
  picked,
  onPick,
}: {
  label?: string;
  title?: string;
  body?: string;
  placeholder?: string;
  cityId?: string | null;
  type?: PlaceSearchType;
  limit?: number;
  picked?: { id: string } | null;
  onPick: (hit: ApiSearchObjectHit) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectError, setSelectError] = useState<string | null>(null);
  const [pendingPlaceId, setPendingPlaceId] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 220);
  const sessionToken = useMemo(createSessionToken, []);

  const objectQuery = useObjectSearchQuery(debounced, { limit });
  const googleQuery = useGooglePlaceSearchQuery(debounced, {
    cityId,
    type,
    sessionToken,
    limit,
  });
  const upsert = useUpsertGooglePlace();

  const objects = objectQuery.data?.objects ?? [];
  const googlePlaces = googleQuery.data?.googlePlaces ?? [];
  const active = query.trim().length >= 2;
  const isFetching =
    active && (objectQuery.isFetching || googleQuery.isFetching);
  const hasResults = objects.length > 0 || googlePlaces.length > 0;

  const pickGoogle = async (hit: ApiGooglePlaceHit) => {
    setSelectError(null);
    setPendingPlaceId(hit.placeId);
    try {
      const res = await upsert.mutateAsync({
        placeId: hit.placeId,
        sessionToken,
        cityId,
      });
      onPick(objectToSearchHit(res.object));
    } catch (err) {
      setSelectError(
        err instanceof Error
          ? err.message
          : "Couldn't add this place. Try again in a moment.",
      );
    } finally {
      setPendingPlaceId(null);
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
          Type at least two characters to search Zoe and Google Places.
        </Body>
      ) : null}

      {(objectQuery.isError || googleQuery.isError) && active ? (
        <Body className="mt-5 text-rank-down">
          Search hit a snag. Try a different phrase in a moment.
        </Body>
      ) : null}

      {selectError ? (
        <Body className="mt-5 text-rank-down">{selectError}</Body>
      ) : null}

      {active && !isFetching && !hasResults ? (
        <Body className="mt-5 text-on-surface-variant">
          No matches. Try the place name with a city or neighborhood.
        </Body>
      ) : null}

      {objects.length > 0 ? (
        <ResultSection label="Zoe catalogue">
          {objects.map((hit) => (
            <ZoeObjectRow
              key={hit.id}
              hit={hit}
              selected={picked?.id === hit.id}
              onPress={() => onPick(hit)}
            />
          ))}
        </ResultSection>
      ) : null}

      {googlePlaces.length > 0 ? (
        <ResultSection label="Google Places" attribution="Powered by Google">
          {googlePlaces.map((hit) => (
            <GooglePlaceRow
              key={hit.placeId}
              hit={hit}
              pending={pendingPlaceId === hit.placeId}
              onPress={() => pickGoogle(hit)}
            />
          ))}
        </ResultSection>
      ) : null}

      {googleQuery.data?.unavailable ? (
        <Label className="mt-5 text-[11px] text-on-surface-variant">
          Google Places is not configured on this server yet.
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
  children: React.ReactNode;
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

function ZoeObjectRow({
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
      {hit.heroImage ? (
        <Image
          source={{ uri: hit.heroImage }}
          style={{ width: 56, height: 56, borderRadius: 8 }}
          contentFit="cover"
        />
      ) : (
        <ImageFallback />
      )}
      <View className="ml-3 flex-1">
        <Text
          className="font-headline text-on-surface text-[15px]"
          numberOfLines={1}
        >
          {hit.title}
        </Text>
        <Label className="mt-0.5 text-[11px]" numberOfLines={1}>
          {hit.subtitle ?? displayObjectType(hit.type)}
          {hit.city ? ` · ${hit.city}` : ""}
        </Label>
      </View>
      <Icon name="chevron-right" size={20} color="#827475" />
    </Pressable>
  );
}

function GooglePlaceRow({
  hit,
  pending,
  onPress,
}: {
  hit: ApiGooglePlaceHit;
  pending: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      className="flex-row items-center rounded-xl p-3 border border-outline-variant/25 active:bg-surface-container-low"
    >
      <View
        style={{ width: 56, height: 56, borderRadius: 8 }}
        className="bg-surface-container-low items-center justify-center"
      >
        <Icon name="place" size={22} color="#55343B" />
      </View>
      <View className="ml-3 flex-1">
        <Text
          className="font-headline text-on-surface text-[15px]"
          numberOfLines={1}
        >
          {hit.title}
        </Text>
        <Label className="mt-0.5 text-[11px]" numberOfLines={1}>
          {hit.subtitle ?? hit.primaryType ?? hit.type}
        </Label>
      </View>
      {pending ? (
        <ActivityIndicator size="small" color="#55343B" />
      ) : (
        <Icon name="add-location-alt" size={20} color="#827475" />
      )}
    </Pressable>
  );
}

function ImageFallback() {
  return (
    <View
      style={{ width: 56, height: 56, borderRadius: 8 }}
      className="bg-surface-container-low items-center justify-center"
    >
      <Icon name="image" size={18} color="#B0A49F" />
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

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

function createSessionToken() {
  const random = Math.random().toString(36).slice(2);
  return `zoe-${Date.now().toString(36)}-${random}`;
}
