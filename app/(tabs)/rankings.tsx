import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Dimensions,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";

import { Avatar } from "@/components/ui/Avatar";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Body, HeadlineItalic, Label, LabelCaps } from "@/components/ui/Text";
import {
  type FashionProduct,
  formatProductPrice,
  getFashionBrand,
  getSavedProducts,
} from "@/data/fashion";
import { cn } from "@/lib/cn";

export default function SavedScreen() {
  const router = useRouter();
  const { height } = Dimensions.get("window");
  const products = getSavedProducts();
  const [index, setIndex] = useState(0);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextIndex = Math.round(event.nativeEvent.contentOffset.y / height);
      if (nextIndex !== index) setIndex(nextIndex);
    },
    [height, index],
  );

  return (
    <View className="flex-1 bg-ink">
      <GlassTopBar
        variant="dark"
        leading={
          <Pressable hitSlop={10} className="active:opacity-70">
            <Icon name="bookmark" size={22} color="#FBF9F6" />
          </Pressable>
        }
        title={
          <Text className="font-label-semibold text-surface text-[18px] tracking-widest">
            ZOE
          </Text>
        }
        trailing={
          <Avatar
            uri="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80"
            size="sm"
          />
        }
      />

      {products.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Icon name="bookmark-border" size={30} color="#FBF9F6" />
          <HeadlineItalic className="mt-4 text-center text-surface text-[25px]">
            Nothing saved yet
          </HeadlineItalic>
          <Body className="mt-2 text-center text-surface/70">
            Mark products as interested and they will appear here.
          </Body>
        </View>
      ) : (
        <ScrollView
          pagingEnabled
          snapToInterval={height}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {products.map((product, itemIndex) => (
            <SavedReelFrame
              key={product.id}
              product={product}
              height={height}
              activeIndex={itemIndex}
              total={products.length}
              onOpenProduct={() => router.push(`/product/${product.id}`)}
              onOpenBrand={(slug) => router.push(`/brand/${slug}`)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function SavedReelFrame({
  product,
  height,
  activeIndex,
  total,
  onOpenProduct,
  onOpenBrand,
}: {
  product: FashionProduct;
  height: number;
  activeIndex: number;
  total: number;
  onOpenProduct: () => void;
  onOpenBrand: (slug: string) => void;
}) {
  const brand = getFashionBrand(product.brandId);
  const colors = product.colors.slice(0, 2).join(", ");
  const productUrl = product.offer.affiliateUrl ?? product.offer.productUrl;
  const shareMessage = brand
    ? `${brand.name} ${product.name} on Zoe`
    : `${product.name} on Zoe`;

  const onShare = () => {
    Share.share({ message: shareMessage }).catch(() => undefined);
  };
  const onOpenRetailer = () => {
    if (productUrl) Linking.openURL(productUrl).catch(() => undefined);
  };

  return (
    <View style={{ height }} className="relative bg-ink">
      <Image
        source={{ uri: product.images[0] }}
        className="absolute inset-0 h-full w-full"
        contentFit="cover"
        transition={220}
      />
      <LinearGradient
        colors={["rgba(15,12,13,0.58)", "rgba(15,12,13,0)"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 220 }}
      />
      <LinearGradient
        colors={["rgba(15,12,13,0)", "rgba(15,12,13,0.78)", "#0F0C0D"]}
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 390,
        }}
      />

      <View className="absolute left-5 top-28">
        <BlurView intensity={28} tint="dark" className="overflow-hidden rounded-full">
          <View className="flex-row items-center gap-2 border border-white/15 bg-white/10 px-3 py-1.5">
            <LabelCaps className="text-surface">Interested</LabelCaps>
            <Text className="font-label text-surface/75 text-[11px]">
              {activeIndex + 1}/{total}
            </Text>
          </View>
        </BlurView>
      </View>

      <View className="absolute right-4 bottom-40 items-center gap-5">
        <RailAction icon="bookmark" label="SAVED" accent="#F5D388" />
        <RailAction icon="open-in-new" label="SHOP" onPress={onOpenRetailer} />
        <RailAction icon="ios-share" label="SEND" onPress={onShare} />
        <RailAction icon="info" label="INFO" onPress={onOpenProduct} />
      </View>

      <View className="absolute left-5 right-24 bottom-28">
        {brand ? (
          <Pressable
            hitSlop={6}
            onPress={() => onOpenBrand(brand.slug)}
            className="mb-3 self-start active:opacity-80"
          >
            <DarkPill icon="storefront" label={brand.name} />
          </Pressable>
        ) : null}

        <Pressable onPress={onOpenProduct} className="active:opacity-90">
          <HeadlineItalic
            className="text-surface text-[28px] leading-[32px]"
            numberOfLines={2}
          >
            {product.name}
          </HeadlineItalic>
          <View className="mt-3 flex-row items-center flex-wrap">
            <Text className="font-label-semibold text-surface text-[15px]">
              {formatProductPrice(product)}
            </Text>
            <View className="mx-2 h-1 w-1 rounded-full bg-surface/60" />
            <Label className="text-surface/90 text-[12px]" numberOfLines={1}>
              {colors}
            </Label>
          </View>
          <Body
            className="mt-3 text-surface/90 text-[13px] leading-[18px]"
            numberOfLines={2}
          >
            {product.recommendedBecause}
          </Body>
        </Pressable>

        <View className="mt-4 flex-row gap-2">
          <DarkPill icon="label" label={product.category} />
          <DarkPill icon="palette" label={product.material} />
        </View>
      </View>
    </View>
  );
}

function RailAction({
  icon,
  label,
  accent,
  onPress,
}: {
  icon: IconName;
  label: string;
  accent?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center active:opacity-70"
      hitSlop={4}
    >
      <BlurView intensity={30} tint="dark" className="overflow-hidden rounded-full">
        <View className="h-12 w-12 items-center justify-center border border-white/20 bg-white/10">
          <Icon name={icon} size={22} color={accent ?? "#FBF9F6"} />
        </View>
      </BlurView>
      <Text className="mt-1 font-label-semibold text-surface text-[10px] tracking-widest">
        {label}
      </Text>
    </Pressable>
  );
}

function DarkPill({ icon, label }: { icon: IconName; label: string }) {
  const compactLabel = useMemo(
    () => (label.length > 18 ? `${label.slice(0, 18)}...` : label),
    [label],
  );

  return (
    <BlurView intensity={28} tint="dark" className="overflow-hidden rounded-full">
      <View className="flex-row items-center gap-1.5 border border-white/15 bg-white/10 px-3 py-1.5">
        <Icon name={icon} size={13} color="#FBF9F6" />
        <Text
          className={cn(
            "font-label-semibold text-surface text-[10px] uppercase tracking-widest",
            "max-w-[150px]",
          )}
          numberOfLines={1}
        >
          {compactLabel}
        </Text>
      </View>
    </BlurView>
  );
}
