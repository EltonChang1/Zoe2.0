import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Body, HeadlineItalic, Label, LabelCaps } from "@/components/ui/Text";
import { Icon } from "@/components/ui/Icon";
import {
  fashionBrands,
  savedCollections,
  seedStyleProfile,
  styleInterests,
} from "@/data/fashion";

const AVATAR =
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80";

export default function ProfileScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-background">
      <GlassTopBar
        leading={
          <Pressable hitSlop={10} className="active:opacity-70">
            <Icon name="menu" size={22} color="#55343B" />
          </Pressable>
        }
        title={
          <Text className="font-label-semibold text-primary text-[18px] tracking-widest">
            ZOE
          </Text>
        }
        trailing={
          <Pressable hitSlop={10} className="active:opacity-70">
            <Icon name="settings" size={21} color="#55343B" />
          </Pressable>
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 96, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="px-6 pt-2 items-center">
          <Avatar uri={AVATAR} size="lg" />
          <HeadlineItalic className="mt-4 text-center text-primary text-[31px]">
            Clara&apos;s style profile
          </HeadlineItalic>
          <Body className="mt-2 text-center max-w-[330px]">
            Minimal layers, clean sneakers, easy workwear, and saved items that
            should sharpen future recommendations.
          </Body>
        </View>

        <View className="mx-5 mt-7 rounded-xl bg-surface-container-low p-5">
          <View className="flex-row justify-between">
            <Stat label="Saved" value="18" />
            <Stat label="Brands" value="6" />
            <Stat label="Searches" value="12" />
          </View>
        </View>

        <View className="px-5 mt-8">
          <View className="mb-3 flex-row items-center justify-between">
            <LabelCaps>Interest onboarding</LabelCaps>
            <Label className="text-[10px] text-primary">MVP seed</Label>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {[
              ...seedStyleProfile.categories,
              ...seedStyleProfile.brands,
              ...seedStyleProfile.styles,
            ].map((item) => (
              <Chip key={item} label={item} variant="active" dense />
            ))}
          </View>
        </View>

        <View className="px-5 mt-8">
          <LabelCaps>Style signals</LabelCaps>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {styleInterests.slice(0, 10).map((item) => (
              <Chip
                key={item}
                label={item}
                variant={
                  seedStyleProfile.styles.includes(item) ? "active" : "filled"
                }
                dense
              />
            ))}
          </View>
        </View>

        <View className="px-5 mt-8">
          <LabelCaps>Followed brands</LabelCaps>
          <View className="mt-3 gap-2">
            {fashionBrands.slice(0, 4).map((brand) => (
              <Pressable
                key={brand.id}
                onPress={() => router.push(`/brand/${brand.slug}`)}
                className="flex-row items-center rounded-xl bg-surface-container-low p-3 active:opacity-80"
              >
                <View className="h-10 w-10 rounded-full bg-background items-center justify-center">
                  <Text className="font-label-semibold text-primary text-[12px]">
                    {brand.name.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View className="ml-3 flex-1">
                  <Text className="font-headline text-on-surface text-[16px]">
                    {brand.name}
                  </Text>
                  <Label className="text-[10px]" numberOfLines={1}>
                    {brand.tags.join(" / ")}
                  </Label>
                </View>
                <Icon name="chevron-right" size={18} color="#827475" />
              </Pressable>
            ))}
          </View>
        </View>

        <View className="px-5 mt-8">
          <LabelCaps>Collections</LabelCaps>
          <View className="mt-3 gap-2">
            {savedCollections.map((collection) => (
              <View
                key={collection.id}
                className="rounded-xl bg-surface-container-low p-4"
              >
                <Text className="font-headline text-on-surface text-[17px]">
                  {collection.title}
                </Text>
                <Label className="mt-1 text-[11px]">
                  {collection.productIds.length} saved products
                </Label>
              </View>
            ))}
          </View>
        </View>

        <View className="px-5 mt-8">
          <Button label="Browse products" onPress={() => router.push("/search")} full />
          <Button
            label="Edit style profile"
            variant="secondary"
            onPress={() => undefined}
            className="mt-3"
            full
          />
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="items-center">
      <Text className="font-headline text-primary text-[24px]">{value}</Text>
      <Label className="mt-1 text-[10px] uppercase tracking-widest">
        {label}
      </Label>
    </View>
  );
}
