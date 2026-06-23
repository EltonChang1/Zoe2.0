import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Linking, Pressable, ScrollView, Share, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { FashionProductCard } from "@/components/cards/FashionProductCard";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Icon } from "@/components/ui/Icon";
import { Body, Headline, HeadlineItalic, Label, LabelCaps } from "@/components/ui/Text";
import {
  formatProductPrice,
  formatUsd,
  type FashionProduct,
  getFashionBrand,
  getFashionProduct,
  getSimilarProducts,
} from "@/data/fashion";
import { useFashionProduct, useRecordOutboundClick } from "@/lib/api/queries";

export default function ProductDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const productQuery = useFashionProduct(id);
  const localProduct = id ? getFashionProduct(id) : undefined;
  const product = (productQuery.data?.product as FashionProduct | undefined) ?? localProduct;
  const brand = product ? getFashionBrand(product.brandId) : undefined;
  const similar = product ? getSimilarProducts(product) : [];
  const outboundClick = useRecordOutboundClick();

  const onShare = () => {
    if (!product || !brand) return;
    Share.share({
      message: `${brand.name} ${product.name} on Zoef\nhttps://zoef.app/product/${product.id}`,
    }).catch(() => undefined);
  };

  const onOpenRetailer = () => {
    const currentProduct = product;
    if (!currentProduct) return;
    const url =
      currentProduct.offer.affiliateUrl ?? currentProduct.offer.productUrl;
    if (!url) return;
    outboundClick.mutate({
      brandId: currentProduct.brandId,
      productId: currentProduct.id,
      sourceScreen: "product",
    });
    Linking.openURL(url).catch(() => undefined);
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
          <Text
            className="font-display-italic text-primary text-[18px]"
            numberOfLines={1}
          >
            {brand?.name ?? "Zoef"}
          </Text>
        }
        trailing={
          <Pressable hitSlop={10} onPress={onShare}>
            <Icon name="ios-share" size={20} color="#55343B" />
          </Pressable>
        }
      />

      {!product || !brand ? (
        <View className="flex-1 items-center justify-center px-6">
          <Headline className="text-center">
            {productQuery.isLoading ? "Loading product" : "Product not found"}
          </Headline>
          <Body className="mt-2 text-center">
            {productQuery.isLoading
              ? "Checking Zoe's normalized product catalog."
              : "This catalog item is not in Zoe's product data."}
          </Body>
          <Button
            label="Back to discover"
            className="mt-5"
            onPress={() => router.replace("/")}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingTop: 88, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
        >
          <Image
            source={{ uri: product.images[0] }}
            className="mx-5 mt-2 rounded-xl bg-surface-container-low"
            style={{ aspectRatio: 4 / 5 }}
            contentFit="cover"
          />

          <View className="px-5 mt-6">
            <Pressable
              onPress={() => router.push(`/brand/${brand.slug}`)}
              className="self-start active:opacity-70"
            >
              <LabelCaps className="text-primary">{brand.name}</LabelCaps>
            </Pressable>
            <HeadlineItalic className="mt-2 text-primary text-[33px] leading-[38px]">
              {product.name}
            </HeadlineItalic>
            <View className="mt-3 flex-row items-center flex-wrap">
              <Text className="font-label-semibold text-on-surface text-[15px]">
                {formatProductPrice(product)}
              </Text>
              {product.salePrice ? (
                <Text className="ml-2 font-label text-outline text-[13px] line-through">
                  {formatUsd(product.price)}
                </Text>
              ) : null}
              <View className="mx-2 h-1 w-1 rounded-full bg-outline" />
              <Label className="text-[12px]">
                {availabilityLabel(product.offer.availability)}
              </Label>
            </View>
            <Body className="mt-4 text-[14px] leading-[21px]">
              {product.description}
            </Body>
          </View>

          <View className="px-5 mt-6 flex-row gap-3">
            <View className="flex-1">
              <Button label="Open retailer" onPress={onOpenRetailer} full />
            </View>
            <Pressable className="h-[46px] w-[46px] items-center justify-center rounded-[2px] border border-outline-variant/30 active:opacity-80">
              <Icon
                name={product.saved ? "bookmark" : "bookmark-border"}
                size={21}
                color="#55343B"
              />
            </Pressable>
          </View>

          <DetailSection label="Colors">
            <View className="flex-row flex-wrap gap-2">
              {product.colors.map((color) => (
                <Chip key={color} label={color} dense variant="filled" />
              ))}
            </View>
          </DetailSection>

          <DetailSection label="Sizes">
            <View className="flex-row flex-wrap gap-2">
              {product.sizes.map((size) => (
                <Chip key={size} label={size} dense variant="ghost" />
              ))}
            </View>
          </DetailSection>

          <View className="mx-5 mt-6 rounded-xl bg-surface-container-low p-5">
            <LabelCaps>Catalog data</LabelCaps>
            <InfoRow label="Category" value={`${product.category} / ${product.subcategory}`} />
            <InfoRow label="Material" value={product.material} />
            <InfoRow label="Retailer" value={product.offer.retailer} />
            <InfoRow label="Outbound route" value="Tracked redirect endpoint later" />
          </View>

          {similar.length > 0 ? (
            <View className="mt-8">
              <View className="px-5 mb-3 flex-row items-center justify-between">
                <LabelCaps>Similar items</LabelCaps>
                <Label className="text-[10px] text-primary">Across brands</Label>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-3 px-5">
                  {similar.map((item) => (
                    <View key={item.id} className="w-40">
                      <FashionProductCard
                        product={item}
                        compact
                        onPress={() => router.push(`/product/${item.id}`)}
                      />
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function DetailSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View className="px-5 mt-6">
      <Label className="mb-2 text-[11px] uppercase tracking-widest">
        {label}
      </Label>
      {children}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-3 flex-row justify-between gap-4">
      <Label className="text-[11px] uppercase tracking-widest">{label}</Label>
      <Text
        className="flex-1 text-right font-body text-on-surface text-[13px]"
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

function availabilityLabel(value: string) {
  if (value === "low_stock") return "Low stock";
  if (value === "out_of_stock") return "Out of stock";
  return "In stock";
}
