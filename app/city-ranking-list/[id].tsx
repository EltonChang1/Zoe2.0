import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  View,
  Text,
} from "react-native";

import { Button } from "@/components/ui/Button";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Icon } from "@/components/ui/Icon";
import {
  Body,
  Display,
  Headline,
  HeadlineItalic,
  Label,
  LabelCaps,
  RankNumber,
  Title,
} from "@/components/ui/Text";
import {
  useAuth,
  useCityRankingDetailQuery,
  useCreateRankingList,
} from "@/lib/api";
import { formatRelativeTime } from "@/lib/time";
import { displayObjectType } from "@/lib/objects/display";
import type { ApiCityRankingEntry } from "@/lib/api/types";

export default function CityRankingListDetailPage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSignedIn } = useAuth();
  const { data, isLoading, isError, error } = useCityRankingDetailQuery(id);
  const createList = useCreateRankingList();
  const list = data?.list;

  const addToMyRanking = async (entry?: ApiCityRankingEntry) => {
    if (!list) return;
    if (!isSignedIn) {
      Alert.alert("Sign in to rank", "Your city rankings live on your account.");
      return;
    }

    try {
      const existingId = data.viewer.officialPersonalListId;
      const listId =
        existingId ??
        (
          await createList.mutateAsync({
            title: personalListTitle(list.title),
            category: list.category,
            cityId: list.cityId,
            listType: "official_city_connected",
            linkedCityRankingListId: list.id,
            visibility: "public",
          })
        ).list.id;
      const objectParam = entry ? `&objectId=${entry.objectId}` : "";
      router.push(`/rank/add?listId=${listId}${objectParam}`);
    } catch (e) {
      Alert.alert(
        "Couldn't start ranking",
        e instanceof Error ? e.message : "Please try again.",
      );
    }
  };

  return (
    <View className="flex-1 bg-background">
      <GlassTopBar
        leading={
          <Pressable hitSlop={10} onPress={() => router.back()}>
            <Icon name="arrow-back" size={22} color="#55343B" />
          </Pressable>
        }
        title={
          <Text className="font-display-italic text-primary text-[18px]">
            Zoe
          </Text>
        }
        trailing={
          <Pressable
            hitSlop={10}
            onPress={() =>
              list
                ? Alert.alert("Saved", `${list.title} was added to your saves.`)
                : undefined
            }
          >
            <Icon name="bookmark-border" size={22} color="#55343B" />
          </Pressable>
        }
      />

      {isLoading && !list && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#55343B" />
        </View>
      )}

      {isError && !list && (
        <View className="flex-1 items-center justify-center px-6 gap-3">
          <Headline>Couldn&apos;t load ranking</Headline>
          <Body>
            {error instanceof Error ? error.message : "Try again in a moment."}
          </Body>
          <Button label="Go back" onPress={() => router.back()} />
        </View>
      )}

      {list && (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingTop: 96, paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="px-6 items-center">
            <LabelCaps className="text-primary">
              {list.city.name} · Ranked by {formatCount(list.activeRankersCount)} locals
            </LabelCaps>
            <Display className="mt-3 text-center text-[36px] leading-[40px]">
              {list.title}
            </Display>
            <Body className="mt-3 text-center">
              {list.lastRecalculatedAt
                ? `Updated ${formatRelativeTime(list.lastRecalculatedAt)}`
                : "Updated today"}
            </Body>
          </View>

          <View className="px-5 mt-6">
            <View className="flex-row gap-2 mb-6">
              {["All", "Friends", "Locals", "People Like You"].map((label, i) => (
                <View
                  key={label}
                  className={
                    i === 0
                      ? "px-3 py-2 rounded-full bg-primary"
                      : "px-3 py-2 rounded-full bg-surface-container-low"
                  }
                >
                  <Text
                    className={
                      i === 0
                        ? "font-label-semibold text-on-primary text-[11px]"
                        : "font-label-semibold text-on-surface-variant text-[11px]"
                    }
                  >
                    {label}
                  </Text>
                </View>
              ))}
            </View>

            {list.entries.length === 0 ? (
              <View className="bg-surface-container-low rounded-xl p-6">
                <LabelCaps>This list is just getting started</LabelCaps>
                <HeadlineItalic className="mt-2 text-primary">
                  Help shape the first ranking.
                </HeadlineItalic>
                <View className="mt-4">
                  <Button
                    label="Add to My Ranking"
                    onPress={() => addToMyRanking()}
                  />
                </View>
              </View>
            ) : (
              list.entries.map((entry) => (
                <CityRankingEntryRow
                  key={entry.id}
                  entry={entry}
                  onOpenObject={() => router.push(`/object/${entry.objectId}`)}
                  onSave={() =>
                    Alert.alert("Saved", `${entry.object.title} was saved.`)
                  }
                  onAdd={() => addToMyRanking(entry)}
                />
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function CityRankingEntryRow({
  entry,
  onOpenObject,
  onSave,
  onAdd,
}: {
  entry: ApiCityRankingEntry;
  onOpenObject: () => void;
  onSave: () => void;
  onAdd: () => void;
}) {
  return (
    <View className="mb-4 bg-surface-container-lowest rounded-xl overflow-hidden">
      {entry.object.heroImage ? (
        <Pressable onPress={onOpenObject} className="active:opacity-90">
          <Image
            source={{ uri: entry.object.heroImage }}
            style={{ aspectRatio: 16 / 9 }}
            contentFit="cover"
            transition={220}
            className="w-full"
          />
        </Pressable>
      ) : null}
      <View className="p-5">
        <View className="flex-row items-start">
          <RankNumber className="w-14 text-[32px] leading-[34px]">
            #{entry.rank}
          </RankNumber>
          <View className="flex-1">
            <Pressable onPress={onOpenObject} className="active:opacity-80">
              <Title>{entry.object.title}</Title>
            </Pressable>
            <Label className="mt-1">
              {[entry.object.neighborhood, displayObjectType(entry.object.type)]
                .filter(Boolean)
                .join(" · ")}
            </Label>
          </View>
          <MovementPill entry={entry} />
        </View>

        <View className="mt-4 flex-row gap-2 flex-wrap">
          {entry.tagsSummary.map((tag) => (
            <View
              key={tag}
              className="px-3 py-1 rounded-full bg-surface-container-low"
            >
              <Label className="text-[11px]">{tag}</Label>
            </View>
          ))}
        </View>

        <View className="mt-5 flex-row items-center justify-between">
          <View>
            <LabelCaps className="text-primary">CityTaste Score</LabelCaps>
            <HeadlineItalic className="mt-1 text-primary">
              {Math.round(entry.citytasteScore)}
            </HeadlineItalic>
          </View>
          <View className="items-end">
            <LabelCaps>Ranked by</LabelCaps>
            <Title className="mt-1 text-[18px]">
              {formatCount(entry.localRankersCount)} locals
            </Title>
          </View>
        </View>

        <View className="mt-5 flex-row gap-3">
          <Button label="Save" variant="secondary" dense onPress={onSave} />
          <Button
            label="Add to My Ranking"
            dense
            className="flex-1"
            onPress={onAdd}
          />
        </View>
      </View>
    </View>
  );
}

function MovementPill({ entry }: { entry: ApiCityRankingEntry }) {
  if (entry.movement === "stable") return null;
  const color = entry.movement === "down" ? "#8B5D5D" : "#547C65";
  const icon =
    entry.movement === "up"
      ? "trending-up"
      : entry.movement === "down"
        ? "trending-down"
        : "fiber-new";
  return (
    <View className="ml-3 flex-row items-center">
      <Icon name={icon} size={16} color={color} />
      {entry.movementDelta ? (
        <Text className="ml-1 font-label text-[12px]" style={{ color }}>
          {entry.movementDelta}
        </Text>
      ) : null}
    </View>
  );
}

function personalListTitle(title: string) {
  const match = title.match(/^(.+)'s Best (.+)$/);
  if (!match) return `My ${title}`;
  return `My Best ${match[1]} ${match[2]}`;
}

function formatCount(count: number) {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}
