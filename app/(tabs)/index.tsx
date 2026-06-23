import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { FashionProductCard } from "@/components/cards/FashionProductCard";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/Chip";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Body, HeadlineItalic } from "@/components/ui/Text";
import { Icon } from "@/components/ui/Icon";
import { useHomeFashionFeed } from "@/lib/api/queries";
import {
  getDiscoverProducts,
  type FashionProduct,
} from "@/data/fashion";

const FEED_CHIPS = [
  { id: "for_you", label: "For You" },
  { id: "new", label: "New In" },
  { id: "sale", label: "Sale" },
  { id: "outerwear", label: "Outerwear" },
  { id: "sneakers", label: "Sneakers" },
  { id: "saved", label: "Saved" },
];

type ProductEntry = { kind: "product"; product: FashionProduct };
type InsightEntry = { kind: "insight"; id: string };
type FeedEntry = ProductEntry | InsightEntry;

export default function DiscoverScreen() {
  const router = useRouter();
  const [activeChipId, setActiveChipId] = useState("for_you");
  const homeFashion = useHomeFashionFeed();
  const localProducts = useMemo(
    () => getDiscoverProducts(activeChipId),
    [activeChipId],
  );
  const products =
    activeChipId === "for_you" &&
    homeFashion.data?.products &&
    homeFashion.data.products.length > 0
      ? homeFashion.data.products
      : localProducts;
  const feed = useMemo(() => withInsight(products), [products]);

  return (
    <View className="flex-1 bg-background">
      <GlassTopBar
        leading={
          <Pressable
            hitSlop={10}
            className="active:opacity-70"
            onPress={() => router.push("/search")}
            accessibilityLabel="Open browse"
          >
            <Icon name="tune" size={22} color="#55343B" />
          </Pressable>
        }
        title={
          <Text
            className="font-display-italic text-primary text-[24px]"
            style={{ letterSpacing: 0 }}
          >
            Zoe
          </Text>
        }
        trailing={
          <Pressable
            className="active:opacity-70"
            hitSlop={10}
            onPress={() => router.push("/profile")}
          >
            <Avatar
              uri="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80"
              size="sm"
            />
          </Pressable>
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 78, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        >
          <View className="flex-row gap-2">
            {FEED_CHIPS.map((chip) => (
              <Chip
                key={chip.id}
                label={chip.label}
                variant={chip.id === activeChipId ? "active" : "filled"}
                onPress={() => setActiveChipId(chip.id)}
              />
            ))}
          </View>
        </ScrollView>

        <View className="flex-row px-4 gap-3 mt-2">
          <MasonryColumn
            entries={feed.filter((_, index) => index % 2 === 0)}
            onOpenProduct={(id) => router.push(`/product/${id}`)}
            onOpenBrowse={() => router.push("/search")}
          />
          <MasonryColumn
            entries={feed.filter((_, index) => index % 2 === 1)}
            onOpenProduct={(id) => router.push(`/product/${id}`)}
            onOpenBrowse={() => router.push("/search")}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function MasonryColumn({
  entries,
  onOpenProduct,
  onOpenBrowse,
}: {
  entries: FeedEntry[];
  onOpenProduct: (id: string) => void;
  onOpenBrowse: () => void;
}) {
  return (
    <View className="flex-1">
      {entries.map((entry) =>
        entry.kind === "product" ? (
          <FashionProductCard
            key={entry.product.id}
            product={entry.product}
            onPress={() => onOpenProduct(entry.product.id)}
          />
        ) : (
          <InsightCard key={entry.id} onPress={onOpenBrowse} />
        ),
      )}
    </View>
  );
}

function InsightCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="mb-4 rounded-xl border border-outline-variant/15 bg-surface-container-low p-5 active:opacity-90"
    >
      <Icon name="filter-list" size={22} color="rgba(85,52,59,0.7)" />
      <HeadlineItalic className="mt-3 text-[21px] leading-[26px]">
        Find the exact version
      </HeadlineItalic>
      <Body className="mt-2 text-[13px]">
        Filter by brand, category, price, size, color, and availability instead
        of opening ten tabs.
      </Body>
    </Pressable>
  );
}

function withInsight(products: FashionProduct[]): FeedEntry[] {
  const entries: FeedEntry[] = products.map((product) => ({
    kind: "product",
    product,
  }));
  entries.splice(Math.min(3, entries.length), 0, {
    kind: "insight",
    id: "browse-filters",
  });
  return entries;
}
