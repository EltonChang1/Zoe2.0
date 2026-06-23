import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import type { FashionProduct } from "@/data/fashion";
import { formatProductPrice, getFashionBrand } from "@/data/fashion";
import { Icon } from "@/components/ui/Icon";
import { Body, Label, Title } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

export function FashionProductCard({
  product,
  onPress,
  compact,
}: {
  product: FashionProduct;
  onPress?: () => void;
  compact?: boolean;
}) {
  const brand = getFashionBrand(product.brandId);

  return (
    <Pressable onPress={onPress} className="mb-4 active:opacity-90">
      <View className="relative">
        <Image
          source={{ uri: product.images[0] }}
          style={{ aspectRatio: compact ? 1 : 4 / 5 }}
          contentFit="cover"
          transition={220}
          className="w-full rounded-xl bg-surface-container-low"
        />
        <View className="absolute top-3 right-3 h-8 w-8 rounded-full bg-background/90 items-center justify-center">
          <Icon
            name={product.saved ? "bookmark" : "bookmark-border"}
            size={17}
            color="#55343B"
          />
        </View>
        {product.salePrice ? (
          <View className="absolute bottom-3 left-3 bg-primary px-2.5 py-1 rounded-[2px]">
            <Text className="font-label-semibold text-on-primary text-[10px] uppercase tracking-widest">
              Sale
            </Text>
          </View>
        ) : null}
      </View>

      <View className="pt-3 pr-1">
        <Label className="text-[10px] uppercase tracking-widest text-primary">
          {brand?.name ?? "Zoef"}
        </Label>
        <Title
          className={cn(
            "mt-1 leading-[20px]",
            compact ? "text-[15px]" : "text-[17px]",
          )}
          numberOfLines={2}
        >
          {product.name}
        </Title>
        <View className="mt-2 flex-row items-center">
          <Text className="font-label-semibold text-on-surface text-[12px]">
            {formatProductPrice(product)}
          </Text>
          <View className="mx-2 h-1 w-1 rounded-full bg-outline" />
          <Label className="text-[11px]" numberOfLines={1}>
            {product.colors.slice(0, 2).join(", ")}
          </Label>
        </View>
        {!compact ? (
          <Body className="mt-2 text-[12px] leading-[17px]" numberOfLines={2}>
            {product.recommendedBecause}
          </Body>
        ) : null}
      </View>
    </Pressable>
  );
}
