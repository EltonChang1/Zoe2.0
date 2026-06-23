import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { Icon } from "@/components/ui/Icon";
import { Body, Label, LabelCaps } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useSearchAllQuery } from "@/lib/api";
import type { RestaurantVisitInput } from "@/lib/api";
import type { ApiSearchUserHit } from "@/lib/api/types";

export type SocialUser = {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
};

export type RestaurantDishDraft = {
  name: string;
  note?: string;
  recommended?: boolean;
};

export type RestaurantSocialDraft = {
  mentionedUsers: SocialUser[];
  companionUsers: SocialUser[];
  visitedAt: string;
  mealType?: NonNullable<RestaurantVisitInput["mealType"]>;
  priceTier?: 1 | 2 | 3 | 4;
  visitNote: string;
  labels: string[];
  dishes: RestaurantDishDraft[];
};

export const emptyRestaurantSocialDraft = (): RestaurantSocialDraft => ({
  mentionedUsers: [],
  companionUsers: [],
  visitedAt: "",
  visitNote: "",
  labels: [],
  dishes: [],
});

const MEAL_TYPES: NonNullable<RestaurantVisitInput["mealType"]>[] = [
  "breakfast",
  "brunch",
  "lunch",
  "dinner",
  "dessert",
  "drinks",
  "other",
];

export function isRestaurantLikeClientObject(type: string | undefined | null) {
  return type === "restaurant" || type === "cafe" || type === "bar" || type === "place";
}

export function mentionedUserIdsFromDraft(draft: RestaurantSocialDraft) {
  return draft.mentionedUsers.map((user) => user.id);
}

export function restaurantVisitInputFromDraft(
  draft: RestaurantSocialDraft,
): RestaurantVisitInput | undefined {
  const companionUserIds = draft.companionUsers.map((user) => user.id);
  const dishes = draft.dishes
    .map((dish) => ({
      name: dish.name.trim(),
      note: dish.note?.trim() || undefined,
      recommended: Boolean(dish.recommended),
    }))
    .filter((dish) => dish.name.length > 0);
  const labels = draft.labels.map((label) => label.trim()).filter(Boolean);
  const visitedAt = normalizeVisitedAt(draft.visitedAt);
  const note = draft.visitNote.trim();

  if (
    companionUserIds.length === 0 &&
    dishes.length === 0 &&
    labels.length === 0 &&
    !visitedAt &&
    !draft.mealType &&
    !draft.priceTier &&
    !note
  ) {
    return undefined;
  }

  return {
    companionUserIds,
    dishes,
    labels,
    visitedAt,
    mealType: draft.mealType,
    priceTier: draft.priceTier,
    note: note || undefined,
  };
}

export function RestaurantSocialFields({
  draft,
  onChange,
  restaurantEnabled,
}: {
  draft: RestaurantSocialDraft;
  onChange: (next: RestaurantSocialDraft) => void;
  restaurantEnabled: boolean;
}) {
  const [labelInput, setLabelInput] = useState("");
  const [dishName, setDishName] = useState("");
  const [dishNote, setDishNote] = useState("");
  const [dishRecommended, setDishRecommended] = useState(true);

  const patch = (partial: Partial<RestaurantSocialDraft>) =>
    onChange({ ...draft, ...partial });

  const addLabel = () => {
    const label = labelInput.trim().replace(/^#/, "");
    if (!label || draft.labels.includes(label) || draft.labels.length >= 12) {
      setLabelInput("");
      return;
    }
    patch({ labels: [...draft.labels, label] });
    setLabelInput("");
  };

  const addDish = () => {
    const name = dishName.trim();
    if (!name || draft.dishes.length >= 12) return;
    patch({
      dishes: [
        ...draft.dishes,
        {
          name,
          note: dishNote.trim() || undefined,
          recommended: dishRecommended,
        },
      ],
    });
    setDishName("");
    setDishNote("");
    setDishRecommended(true);
  };

  return (
    <View className="mt-8">
      <LabelCaps>People</LabelCaps>
      <UserPicker
        label="Mention"
        users={draft.mentionedUsers}
        onChange={(mentionedUsers) => patch({ mentionedUsers })}
      />

      {restaurantEnabled ? (
        <>
          <View className="mt-7">
            <LabelCaps>Restaurant details</LabelCaps>
            <UserPicker
              label="With"
              users={draft.companionUsers}
              onChange={(companionUsers) => patch({ companionUsers })}
            />
          </View>

          <View className="mt-5 gap-3">
            <TextInput
              value={draft.visitedAt}
              onChangeText={(visitedAt) => patch({ visitedAt })}
              placeholder="Visit date (YYYY-MM-DD, optional)"
              placeholderTextColor="rgba(80,68,70,0.55)"
              className="border-b border-outline-variant/30 pb-2 font-body text-on-surface text-[14px]"
            />
            <TextInput
              value={draft.visitNote}
              onChangeText={(visitNote) => patch({ visitNote })}
              placeholder="Visit note"
              placeholderTextColor="rgba(80,68,70,0.55)"
              multiline
              className="border-b border-outline-variant/30 pb-2 font-body text-on-surface text-[14px]"
              style={{ minHeight: 52 }}
            />
          </View>

          <View className="mt-5">
            <Label className="text-[11px] uppercase tracking-widest">
              Meal
            </Label>
            <View className="mt-2 flex-row flex-wrap gap-2">
              {MEAL_TYPES.map((mealType) => (
                <Chip
                  key={mealType}
                  label={mealType}
                  active={draft.mealType === mealType}
                  onPress={() =>
                    patch({
                      mealType:
                        draft.mealType === mealType ? undefined : mealType,
                    })
                  }
                />
              ))}
            </View>
          </View>

          <View className="mt-5">
            <Label className="text-[11px] uppercase tracking-widest">
              Price
            </Label>
            <View className="mt-2 flex-row gap-2">
              {([1, 2, 3, 4] as const).map((tier) => (
                <Chip
                  key={tier}
                  label={"$".repeat(tier)}
                  active={draft.priceTier === tier}
                  onPress={() =>
                    patch({
                      priceTier: draft.priceTier === tier ? undefined : tier,
                    })
                  }
                />
              ))}
            </View>
          </View>

          <View className="mt-5">
            <Label className="text-[11px] uppercase tracking-widest">
              Dishes
            </Label>
            <View className="mt-2 gap-2">
              {draft.dishes.map((dish, index) => (
                <Pressable
                  key={`${dish.name}:${index}`}
                  onPress={() =>
                    patch({
                      dishes: draft.dishes.filter((_, i) => i !== index),
                    })
                  }
                  className="rounded-lg bg-surface-container-low px-3 py-2 active:opacity-70"
                >
                  <Text className="font-headline text-on-surface text-[14px]">
                    {dish.name}
                    {dish.recommended ? " · rec" : ""}
                  </Text>
                  {dish.note ? (
                    <Label className="mt-0.5 text-[11px]">{dish.note}</Label>
                  ) : null}
                </Pressable>
              ))}
            </View>
            <View className="mt-3 gap-2">
              <TextInput
                value={dishName}
                onChangeText={setDishName}
                placeholder="Dish ordered"
                placeholderTextColor="rgba(80,68,70,0.55)"
                className="border-b border-outline-variant/30 pb-2 font-body text-on-surface text-[14px]"
              />
              <TextInput
                value={dishNote}
                onChangeText={setDishNote}
                placeholder="Dish note (optional)"
                placeholderTextColor="rgba(80,68,70,0.55)"
                className="border-b border-outline-variant/30 pb-2 font-body text-on-surface text-[14px]"
              />
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => setDishRecommended(!dishRecommended)}
                  className="flex-row items-center gap-2 py-2 active:opacity-70"
                >
                  <Icon
                    name={dishRecommended ? "check-circle" : "radio-button-unchecked"}
                    size={18}
                    color="#55343B"
                  />
                  <Label className="text-[11px]">Recommend</Label>
                </Pressable>
                <Pressable
                  onPress={addDish}
                  disabled={!dishName.trim()}
                  className={cn("py-2 active:opacity-70", !dishName.trim() && "opacity-40")}
                >
                  <LabelCaps className="text-primary text-[10px]">
                    Add dish
                  </LabelCaps>
                </Pressable>
              </View>
            </View>
          </View>

          <View className="mt-5">
            <Label className="text-[11px] uppercase tracking-widest">
              Labels
            </Label>
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              {draft.labels.map((label) => (
                <Pressable
                  key={label}
                  onPress={() =>
                    patch({
                      labels: draft.labels.filter((item) => item !== label),
                    })
                  }
                  className="rounded-full bg-surface-container-low px-3 py-1 active:opacity-70"
                >
                  <Text className="font-label text-on-surface-variant text-[12px]">
                    #{label}
                  </Text>
                </Pressable>
              ))}
              <TextInput
                value={labelInput}
                onChangeText={setLabelInput}
                onSubmitEditing={addLabel}
                onBlur={addLabel}
                placeholder={draft.labels.length === 0 ? "Add labels..." : ""}
                placeholderTextColor="rgba(80,68,70,0.45)"
                className="min-w-[110px] flex-1 font-body text-on-surface text-[14px]"
              />
            </View>
          </View>
        </>
      ) : (
        <Body className="mt-3 text-[13px] text-on-surface-variant">
          Restaurant details unlock for restaurants, cafes, bars, and food places.
        </Body>
      )}
    </View>
  );
}

function UserPicker({
  label,
  users,
  onChange,
}: {
  label: string;
  users: SocialUser[];
  onChange: (users: SocialUser[]) => void;
}) {
  const [query, setQuery] = useState("");
  const search = useSearchAllQuery(query, { limit: 6, minLength: 2 });
  const hits = search.data?.users ?? [];

  const add = (hit: ApiSearchUserHit) => {
    if (users.some((user) => user.id === hit.id)) {
      setQuery("");
      return;
    }
    onChange([
      ...users,
      {
        id: hit.id,
        handle: hit.handle,
        displayName: hit.displayName,
        avatarUrl: hit.avatarUrl,
      },
    ]);
    setQuery("");
  };

  return (
    <View className="mt-3">
      <Label className="text-[11px] uppercase tracking-widest">{label}</Label>
      <View className="mt-2 flex-row flex-wrap items-center gap-2">
        {users.map((user) => (
          <Pressable
            key={user.id}
            onPress={() => onChange(users.filter((item) => item.id !== user.id))}
            className="rounded-full bg-surface-container-low px-3 py-1 active:opacity-70"
          >
            <Text className="font-label text-on-surface-variant text-[12px]">
              @{user.handle}
            </Text>
          </Pressable>
        ))}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={users.length === 0 ? "Search users..." : ""}
          placeholderTextColor="rgba(80,68,70,0.45)"
          autoCorrect={false}
          autoCapitalize="none"
          className="min-w-[130px] flex-1 font-body text-on-surface text-[14px]"
        />
      </View>
      {query.trim().length >= 2 && hits.length > 0 ? (
        <View className="mt-2 rounded-xl border border-outline-variant/20 bg-surface-container-lowest">
          {hits.map((hit) => (
            <Pressable
              key={hit.id}
              onPress={() => add(hit)}
              className="flex-row items-center justify-between px-3 py-2 active:bg-surface-container-low"
            >
              <View>
                <Text className="font-headline text-on-surface text-[14px]">
                  {hit.displayName}
                </Text>
                <Label className="text-[11px]">@{hit.handle}</Label>
              </View>
              <Icon name="add" size={18} color="#55343B" />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={cn(
        "rounded-full border px-3 py-1 active:opacity-70",
        active
          ? "border-primary/50 bg-primary/10"
          : "border-outline-variant/25 bg-surface-container-lowest",
      )}
    >
      <Text className="font-label text-on-surface-variant text-[12px]">
        {label}
      </Text>
    </Pressable>
  );
}

function normalizeVisitedAt(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return trimmed;
  return date.toISOString();
}
