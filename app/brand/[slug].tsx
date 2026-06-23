import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { FashionProductCard } from "@/components/cards/FashionProductCard";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Icon } from "@/components/ui/Icon";
import {
  Body,
  Headline,
  HeadlineItalic,
  Label,
  LabelCaps,
} from "@/components/ui/Text";
import {
  formatBrandRouteStrategy,
  type FashionBrand,
  getFashionBrand,
  getPreviewProductsForBrand,
} from "@/data/fashion";
import { useFashionBrand, useFashionBrandProducts } from "@/lib/api/queries";
import { rememberRecentBrand } from "@/lib/fashion/recent-brands";

export default function BrandDetailScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const localBrand = slug ? getFashionBrand(slug) : undefined;
  const brandQuery = useFashionBrand(slug);
  const productsQuery = useFashionBrandProducts(slug, "newest");
  const brand = (brandQuery.data?.brand as FashionBrand | undefined) ?? localBrand;
  const backendProducts = productsQuery.data?.products ?? [];
  const previewProducts = slug ? getPreviewProductsForBrand(slug) : [];
  const products = backendProducts.length > 0 ? backendProducts : previewProducts;
  const showingPreviewProducts = backendProducts.length === 0 && previewProducts.length > 0;
  const loadingBrand = brandQuery.isLoading && !brand;

  useEffect(() => {
    if (brand?.slug) {
      rememberRecentBrand(brand.slug);
    }
  }, [brand?.slug]);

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
            {brand?.name ?? "Brand"}
          </Text>
        }
        trailing={
          <Pressable
            hitSlop={10}
            onPress={() => brand && Linking.openURL(brand.websiteUrl)}
          >
            <Icon name="open-in-new" size={20} color="#55343B" />
          </Pressable>
        }
      />

      {!brand && loadingBrand ? (
        <View className="flex-1 items-center justify-center px-6">
          <Headline className="text-center">Loading brand</Headline>
          <Body className="mt-2 text-center">
            {"Checking Zoe's routed brand catalog."}
          </Body>
        </View>
      ) : !brand ? (
        <View className="flex-1 items-center justify-center px-6">
          <Headline className="text-center">Brand not found</Headline>
          <Body className="mt-2 text-center">
            {"This brand is not in Zoe's routed brand catalog."}
          </Body>
          <Button
            label="Back to browse"
            className="mt-5"
            onPress={() => router.replace("/search")}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingTop: 88, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
        >
          <View
            className="mx-5 mt-2 rounded-xl bg-white px-12 items-center justify-center"
            style={{ aspectRatio: 16 / 10 }}
          >
            <Image
              source={{ uri: brand.logoUrl }}
              className="h-20 w-full"
              contentFit="contain"
            />
          </View>

          <View className="px-5 mt-6">
            <LabelCaps className="text-primary">{brand.origin}</LabelCaps>
            <HeadlineItalic className="mt-2 text-primary text-[36px]">
              {brand.name}
            </HeadlineItalic>
            <Body className="mt-3 text-[14px] leading-[21px]">
              {brand.description}
            </Body>
            <View className="mt-4 flex-row flex-wrap gap-2">
              {brand.tags.map((tag) => (
                <Chip key={tag} label={tag} dense variant="filled" />
              ))}
            </View>
          </View>

          <View className="px-5 mt-6 flex-row gap-3">
            <View className="flex-1">
              <Button label="Follow brand" onPress={() => undefined} full />
            </View>
            <View className="flex-1">
              <Button
                label="Open site"
                variant="secondary"
                onPress={() => Linking.openURL(brand.websiteUrl)}
                full
              />
            </View>
          </View>

          <View className="px-5 mt-8 mb-3 flex-row items-center justify-between">
            <LabelCaps>
              {productsQuery.isFetching && products.length === 0
                ? "Loading products"
                : showingPreviewProducts
                  ? `${products.length} preview products`
                  : `${products.length} products`}
            </LabelCaps>
            <Label className="text-[10px] text-primary">
              {brand.priority ?? "Seeded"}
            </Label>
          </View>

          {showingPreviewProducts ? (
            <View className="mx-5 mb-5 rounded-xl bg-surface-container-low p-5">
              <Icon name="route" size={22} color="#55343B" />
              <HeadlineItalic className="mt-2 text-[22px]">
                Preview catalog
              </HeadlineItalic>
              <Body className="mt-2 text-[13px] leading-[19px]">
                These Zoe cards are local placeholders for {brand.name}. Real
                products will replace them after an approved feed, partner API,
                or permitted catalog route is connected.
              </Body>
              <View className="mt-4 gap-2">
                <InfoRow
                  label="Route"
                  value={formatBrandRouteStrategy(brand.routeStrategy)}
                />
                <InfoRow
                  label="Source"
                  value={brand.domain ?? brand.websiteUrl}
                />
                <InfoRow
                  label="Status"
                  value={brand.verificationStatus ?? "Seeded"}
                />
              </View>
            </View>
          ) : null}

          {products.length === 0 ? (
            <View className="mx-5 rounded-xl bg-surface-container-low p-5">
              <Icon name="route" size={22} color="#55343B" />
              <HeadlineItalic className="mt-2 text-[22px]">
                Routed for catalog ingestion
              </HeadlineItalic>
              <Body className="mt-2 text-[13px] leading-[19px]">
                Zoe has a brand page and outbound route for {brand.name}. Product
                cards appear here after an approved feed, partner API, or
                permitted catalog route is connected.
              </Body>
              <View className="mt-4 gap-2">
                <InfoRow
                  label="Route"
                  value={formatBrandRouteStrategy(brand.routeStrategy)}
                />
                <InfoRow
                  label="Source"
                  value={brand.domain ?? brand.websiteUrl}
                />
                <InfoRow
                  label="Status"
                  value={brand.verificationStatus ?? "Seeded"}
                />
              </View>
            </View>
          ) : (
            <View className="flex-row px-4 gap-3">
              <View className="flex-1">
                {products
                  .filter((_, index) => index % 2 === 0)
                  .map((product) => (
                    <FashionProductCard
                      key={product.id}
                      product={product}
                      compact
                      onPress={() => router.push(`/product/${product.id}`)}
                    />
                  ))}
              </View>
              <View className="flex-1">
                {products
                  .filter((_, index) => index % 2 === 1)
                  .map((product) => (
                    <FashionProductCard
                      key={product.id}
                      product={product}
                      compact
                      onPress={() => router.push(`/product/${product.id}`)}
                    />
                  ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4">
      <Label className="text-[10px] uppercase tracking-widest">{label}</Label>
      <Text
        className="flex-1 text-right font-body text-on-surface text-[12px]"
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}
