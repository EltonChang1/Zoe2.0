import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useCallback, useMemo, useState } from "react";
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { FashionProductCard } from "@/components/cards/FashionProductCard";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { GlassTopBar } from "@/components/nav/GlassTopBar";
import { Body, HeadlineItalic, Label, LabelCaps } from "@/components/ui/Text";
import { Icon } from "@/components/ui/Icon";
import { useFashionBrands, useFashionSearch } from "@/lib/api/queries";
import {
  type FashionBrand,
  type FashionProduct,
  fashionCategories,
  formatBrandRouteStrategy,
  getBrowseBrands,
  getPreviewProductsForBrand,
  searchFashionBrands,
  searchFashionProducts,
} from "@/data/fashion";
import { readRecentBrandSlugs } from "@/lib/fashion/recent-brands";

const PRICE_FILTERS = [
  { label: "Any", value: undefined },
  { label: "Under $75", value: 75 },
  { label: "Under $150", value: 150 },
  { label: "Under $300", value: 300 },
];

const SORTS = [
  { id: "recommended", label: "Recommended" },
  { id: "newest", label: "Newest" },
  { id: "price_low", label: "Price low" },
  { id: "price_high", label: "Price high" },
] as const;

const DEFAULT_BROWSE_FEED_SLUGS = [
  "uniqlo",
  "cos",
  "new-balance",
  "aritzia",
  "ganni",
  "skims",
  "adidas",
  "zara",
];

export default function BrowseScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const [brandSlug, setBrandSlug] = useState<string | undefined>();
  const [maxPrice, setMaxPrice] = useState<number | undefined>();
  const [sort, setSort] =
    useState<(typeof SORTS)[number]["id"]>("recommended");
  const [filterOpen, setFilterOpen] = useState(false);
  const [recentBrandSlugs, setRecentBrandSlugs] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      setRecentBrandSlugs(readRecentBrandSlugs());
    }, []),
  );

  const hasActiveBrowse =
    query.trim().length > 0 ||
    Boolean(category) ||
    Boolean(brandSlug) ||
    Boolean(maxPrice);
  const fashionSearch = useFashionSearch({
    query,
    category,
    brand: brandSlug,
    priceMax: maxPrice,
    sort,
    limit: 40,
    enabled: hasActiveBrowse,
  });
  const allBrands = useFashionBrands(undefined, 800);
  const brandSearch = useFashionBrands(query.trim(), 12);

  const localResults = useMemo(
    () =>
      searchFashionProducts({
        query,
        category,
        brandSlug,
        maxPrice,
        sort,
      }),
    [brandSlug, category, maxPrice, query, sort],
  );
  const matchingBrands = useMemo(
    () =>
      query.trim().length > 0
        ? ((brandSearch.data?.brands as FashionBrand[] | undefined) ??
          searchFashionBrands(query, 12))
        : [],
    [brandSearch.data?.brands, query],
  );
  const browseBrands = useMemo(
    () =>
      (allBrands.data?.brands as FashionBrand[] | undefined) ??
      getBrowseBrands(),
    [allBrands.data?.brands],
  );
  const activeBrand = useMemo(() => {
    if (brandSlug) {
      return browseBrands.find((brand) => brand.slug === brandSlug);
    }
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return undefined;
    return matchingBrands.find(
      (brand) =>
        brand.slug.toLowerCase() === normalizedQuery ||
        brand.name.toLowerCase() === normalizedQuery,
    );
  }, [brandSlug, browseBrands, matchingBrands, query]);
  const isBrandStoreContext = Boolean(activeBrand);
  const backendProducts = fashionSearch.data?.products ?? [];
  const previewResults = useMemo(
    () =>
      activeBrand
        ? getPreviewProductsForBrand(activeBrand.slug, {
            category,
            maxPrice,
            query,
            sort,
          })
        : [],
    [activeBrand, category, maxPrice, query, sort],
  );
  const defaultBrowseFeed = useMemo(
    () => buildBrowseBrandFeed(browseBrands, recentBrandSlugs),
    [browseBrands, recentBrandSlugs],
  );
  const results =
    backendProducts.length > 0
      ? backendProducts
      : isBrandStoreContext
        ? previewResults
        : localResults;
  const activeFilterChips = useMemo(() => {
    const priceLabel = PRICE_FILTERS.find(
      (item) => item.value === maxPrice,
    )?.label;
    const sortLabel = SORTS.find((item) => item.id === sort)?.label;
    const brandLabel =
      activeBrand?.name ?? (brandSlug ? humanizeSlug(brandSlug) : undefined);

    return [
      category
        ? {
            id: "category",
            label: category,
            onPress: () => setCategory(undefined),
          }
        : undefined,
      brandSlug && brandLabel
        ? {
            id: "brand",
            label: brandLabel,
            onPress: () => setBrandSlug(undefined),
          }
        : undefined,
      maxPrice
        ? {
            id: "price",
            label: priceLabel ?? `Under $${maxPrice}`,
            onPress: () => setMaxPrice(undefined),
          }
        : undefined,
      sort !== "recommended" && sortLabel
        ? {
            id: "sort",
            label: sortLabel,
            onPress: () => setSort("recommended"),
          }
        : undefined,
    ].filter(
      (item): item is { id: string; label: string; onPress: () => void } =>
        Boolean(item),
    );
  }, [activeBrand?.name, brandSlug, category, maxPrice, sort]);
  const activeFilterCount = [
    category,
    brandSlug,
    maxPrice,
    sort !== "recommended" ? sort : undefined,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setCategory(undefined);
    setBrandSlug(undefined);
    setMaxPrice(undefined);
    setSort("recommended");
  };

  return (
    <View className="flex-1 bg-background">
      <GlassTopBar
        leading={
          <Pressable hitSlop={10} className="active:opacity-70">
            <Icon name="search" size={22} color="#55343B" />
          </Pressable>
        }
        title={
          <Text className="font-label-semibold text-primary text-[18px] tracking-widest">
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

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 96, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-5 mb-6">
          <LabelCaps className="text-primary">Browse</LabelCaps>
          <View className="mt-4 flex-row items-center border-b border-outline-variant/40 pb-3">
            <Icon name="search" size={22} color="#504446" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="black leather jacket, work trouser, silver bag"
              placeholderTextColor="rgba(80,68,70,0.58)"
              autoCorrect={false}
              autoCapitalize="none"
              className="flex-1 ml-3 font-headline-italic text-on-surface text-[21px]"
              style={{ paddingVertical: 6 }}
            />
            {query.length > 0 ? (
              <Pressable
                hitSlop={8}
                onPress={() => setQuery("")}
                className="active:opacity-70"
              >
                <Icon name="close" size={22} color="#504446" />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View className="px-5 mb-6 flex-row items-start justify-between gap-3">
          <View className="min-h-10 flex-1 flex-row flex-wrap items-center gap-2">
            {activeFilterChips.map((chip) => (
              <Chip
                key={chip.id}
                label={chip.label}
                dense
                variant="active"
                onPress={chip.onPress}
              />
            ))}
          </View>
          <Pressable
            onPress={() => setFilterOpen(true)}
            className="h-10 flex-row items-center gap-2 rounded-[2px] border border-outline-variant/30 px-4 active:opacity-80"
          >
            <Icon name="filter-list" size={18} color="#55343B" />
            <Text className="font-label-semibold text-primary text-[11px] uppercase tracking-widest">
              {activeFilterCount > 0
                ? `Filter ${activeFilterCount}`
                : "Filter"}
            </Text>
          </Pressable>
        </View>

        {hasActiveBrowse && matchingBrands.length > 0 ? (
          <BrandMatchRail
            brands={matchingBrands}
            onOpenBrand={(slug) => router.push(`/brand/${slug}`)}
          />
        ) : null}

        {isBrandStoreContext && backendProducts.length === 0 ? (
          <PreviewNotice brand={activeBrand} />
        ) : null}

        {!hasActiveBrowse ? (
          <ProductMasonry
            products={defaultBrowseFeed}
            onOpenProduct={(id) => router.push(`/product/${id}`)}
          />
        ) : results.length === 0 ? (
          <EmptySearchState
            brand={activeBrand}
            onOpenBrand={(slug) => router.push(`/brand/${slug}`)}
          />
        ) : (
          <ProductMasonry
            products={results}
            onOpenProduct={(id) => router.push(`/product/${id}`)}
          />
        )}
      </ScrollView>

      <FilterSheet
        visible={filterOpen}
        resultCount={results.length}
        categories={fashionCategories}
        brands={browseBrands}
        category={category}
        brandSlug={brandSlug}
        maxPrice={maxPrice}
        sort={sort}
        onClose={() => setFilterOpen(false)}
        onClear={clearFilters}
        onSelectCategory={(id) => setCategory(category === id ? undefined : id)}
        onSelectBrand={(id) => setBrandSlug(brandSlug === id ? undefined : id)}
        onSelectPrice={setMaxPrice}
        onSelectSort={setSort}
      />
    </View>
  );
}

function ProductMasonry({
  products,
  onOpenProduct,
}: {
  products: FashionProduct[];
  onOpenProduct: (id: string) => void;
}) {
  return (
    <View className="flex-row px-4 gap-3">
      <View className="flex-1">
        {products
          .filter((_, index) => index % 2 === 0)
          .map((product) => (
            <FashionProductCard
              key={product.id}
              product={product}
              compact
              onPress={() => onOpenProduct(product.id)}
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
              onPress={() => onOpenProduct(product.id)}
            />
          ))}
      </View>
    </View>
  );
}

function buildBrowseBrandFeed(
  brands: FashionBrand[],
  recentBrandSlugs: string[],
): FashionProduct[] {
  const brandsBySlug = new Map(brands.map((brand) => [brand.slug, brand]));
  const orderedSlugs = uniqueStrings([
    ...recentBrandSlugs,
    ...DEFAULT_BROWSE_FEED_SLUGS,
    ...brands
      .slice()
      .sort((a, b) => b.popularity - a.popularity)
      .map((brand) => brand.slug),
  ]);
  const orderedBrands = orderedSlugs
    .map((slug) => brandsBySlug.get(slug))
    .filter((brand): brand is FashionBrand => Boolean(brand))
    .slice(0, 10);
  const productGroups = orderedBrands.map((brand) => ({
    brand,
    products: getPreviewProductsForBrand(brand.slug, { limit: 2 }),
  }));
  const output: FashionProduct[] = [];

  for (let productIndex = 0; productIndex < 2; productIndex += 1) {
    for (const group of productGroups) {
      const product = group.products[productIndex];
      if (product) {
        output.push({
          ...product,
          recommendedBecause: recentBrandSlugs.includes(group.brand.slug)
            ? `Recently viewed from ${group.brand.name}`
            : `Popular from ${group.brand.name}`,
        });
      }
      if (output.length >= 16) return output;
    }
  }

  return output;
}

function uniqueStrings(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function humanizeSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function PreviewNotice({ brand }: { brand?: FashionBrand }) {
  if (!brand) return null;
  return (
    <View className="mx-5 mb-5 rounded-xl bg-surface-container-low p-4">
      <Icon name="route" size={20} color="#55343B" />
      <HeadlineItalic className="mt-2 text-[20px]">
        Preview catalog
      </HeadlineItalic>
      <Body className="mt-1 text-[13px] leading-[18px]">
        These Zoe cards are local placeholders for {brand.name} until an
        approved product feed is connected.
      </Body>
      <View className="mt-3 gap-2">
        <InfoRow label="Route" value={formatBrandRouteStrategy(brand.routeStrategy)} />
        <InfoRow label="Source" value={brand.domain ?? brand.websiteUrl} />
      </View>
    </View>
  );
}

function EmptySearchState({
  brand,
  onOpenBrand,
}: {
  brand?: FashionBrand;
  onOpenBrand: (slug: string) => void;
}) {
  if (brand) {
    return (
      <View className="mx-5 rounded-xl bg-surface-container-low p-5">
        <Icon name="route" size={22} color="#55343B" />
        <HeadlineItalic className="mt-2 text-[22px]">
          Product ingestion pending
        </HeadlineItalic>
        <Body className="mt-2 text-[13px] leading-[19px]">
          Zoe has routed {brand.name}, but no approved product feed has been
          published yet. Once an affiliate catalog, partner feed, or permitted
          merchant feed is connected, this search will show newest products
          from {brand.name} in Zoe cards.
        </Body>
        <View className="mt-4 gap-2">
          <InfoRow label="Route" value={formatBrandRouteStrategy(brand.routeStrategy)} />
          <InfoRow label="Source" value={brand.domain ?? brand.websiteUrl} />
          <InfoRow label="Status" value={brand.verificationStatus ?? "Seeded"} />
        </View>
        <View className="mt-5 flex-row gap-3">
          <View className="flex-1">
            <Button label="Open brand" onPress={() => onOpenBrand(brand.slug)} full />
          </View>
          {brand.websiteUrl ? (
            <View className="flex-1">
              <Button
                label="Open site"
                variant="secondary"
                onPress={() => Linking.openURL(brand.websiteUrl)}
                full
              />
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View className="mx-5 rounded-xl bg-surface-container-low p-5">
      <Icon name="search-off" size={22} color="#55343B" />
      <HeadlineItalic className="mt-2 text-[22px]">
        No product matches yet
      </HeadlineItalic>
      <Body className="mt-2 text-[13px]">
        Try one of the routed brand pages above, remove a filter, or use a
        broader phrase.
      </Body>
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

function BrandMatchRail({
  brands,
  onOpenBrand,
}: {
  brands: FashionBrand[];
  onOpenBrand: (slug: string) => void;
}) {
  return (
    <View className="mb-7">
      <View className="px-5 mb-3 flex-row items-center justify-between">
        <LabelCaps>Brand matches</LabelCaps>
        <Label className="text-[10px] text-primary">
          {brands.length} routed
        </Label>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-3 px-5">
          {brands.map((brand) => (
            <BrandCard
              key={brand.id}
              brand={brand}
              onPress={() => onOpenBrand(brand.slug)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function FilterSheet({
  visible,
  resultCount,
  categories,
  brands,
  category,
  brandSlug,
  maxPrice,
  sort,
  onClose,
  onClear,
  onSelectCategory,
  onSelectBrand,
  onSelectPrice,
  onSelectSort,
}: {
  visible: boolean;
  resultCount: number;
  categories: string[];
  brands: FashionBrand[];
  category?: string;
  brandSlug?: string;
  maxPrice?: number;
  sort: (typeof SORTS)[number]["id"];
  onClose: () => void;
  onClear: () => void;
  onSelectCategory: (id: string) => void;
  onSelectBrand: (id: string) => void;
  onSelectPrice: (value: number | undefined) => void;
  onSelectSort: (value: (typeof SORTS)[number]["id"]) => void;
}) {
  const [filterQuery, setFilterQuery] = useState("");
  const normalizedFilterQuery = filterQuery.trim().toLowerCase();
  const matchesFilterQuery = (values: Array<string | undefined>) =>
    !normalizedFilterQuery ||
    values
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedFilterQuery);
  const visibleCategories = categories.filter((item) =>
    matchesFilterQuery([item]),
  );
  const visibleBrands = normalizedFilterQuery
    ? brands.filter((brand) =>
        matchesFilterQuery([
          brand.name,
          brand.slug,
          brand.domain,
          brand.categoryFocus,
          brand.priceTier,
        ]),
      )
    : brands;
  const visiblePriceFilters = PRICE_FILTERS.filter((price) =>
    matchesFilterQuery([price.label]),
  );
  const visibleSorts = SORTS.filter((item) =>
    matchesFilterQuery([item.label, item.id.replace(/_/g, " ")]),
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/20">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="max-h-[82%] rounded-t-[8px] bg-background px-5 pt-5 pb-8">
          <View className="mb-5 flex-row items-center justify-between">
            <View>
              <LabelCaps className="text-primary">{resultCount} results</LabelCaps>
              <HeadlineItalic className="mt-1 text-primary text-[28px]">
                Filter
              </HeadlineItalic>
            </View>
            <Pressable
              hitSlop={10}
              onPress={onClose}
              className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-low active:opacity-80"
            >
              <Icon name="close" size={20} color="#55343B" />
            </Pressable>
          </View>

          <View className="mb-5 flex-row items-center border-b border-outline-variant/40 pb-3">
            <Icon name="search" size={20} color="#504446" />
            <TextInput
              value={filterQuery}
              onChangeText={setFilterQuery}
              placeholder="Search brands or filters"
              placeholderTextColor="rgba(80,68,70,0.58)"
              autoCorrect={false}
              autoCapitalize="none"
              className="ml-3 flex-1 font-body text-on-surface text-[16px]"
              style={{ paddingVertical: 6 }}
            />
            {filterQuery.length > 0 ? (
              <Pressable
                hitSlop={8}
                onPress={() => setFilterQuery("")}
                className="active:opacity-70"
              >
                <Icon name="close" size={20} color="#504446" />
              </Pressable>
            ) : null}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <FilterSection label="Category">
              {visibleCategories.length > 0 ? (
                visibleCategories.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    dense
                    variant={category === item ? "active" : "filled"}
                    onPress={() => onSelectCategory(item)}
                  />
                ))
              ) : (
                <FilterNoMatches />
              )}
            </FilterSection>

            <FilterSection label="Brand">
              {visibleBrands.length > 0 ? (
                visibleBrands.map((brand) => (
                  <Chip
                    key={brand.id}
                    label={brand.name}
                    dense
                    variant={brandSlug === brand.slug ? "active" : "filled"}
                    onPress={() => onSelectBrand(brand.slug)}
                  />
                ))
              ) : (
                <FilterNoMatches />
              )}
            </FilterSection>

            <FilterSection label="Price">
              {visiblePriceFilters.length > 0 ? (
                visiblePriceFilters.map((price) => (
                  <Chip
                    key={price.label}
                    label={price.label}
                    dense
                    variant={maxPrice === price.value ? "active" : "filled"}
                    onPress={() => onSelectPrice(price.value)}
                  />
                ))
              ) : (
                <FilterNoMatches />
              )}
            </FilterSection>

            <FilterSection label="Sort">
              {visibleSorts.length > 0 ? (
                visibleSorts.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.label}
                    dense
                    variant={sort === item.id ? "active" : "filled"}
                    onPress={() => onSelectSort(item.id)}
                  />
                ))
              ) : (
                <FilterNoMatches />
              )}
            </FilterSection>
          </ScrollView>

          <View className="mt-5 flex-row gap-3">
            <Pressable
              onPress={onClear}
              className="h-12 flex-1 items-center justify-center rounded-[2px] border border-outline-variant/30 active:opacity-80"
            >
              <Text className="font-label-semibold text-primary text-[12px] uppercase tracking-widest">
                Clear
              </Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              className="h-12 flex-1 items-center justify-center rounded-[2px] bg-primary active:opacity-90"
            >
              <Text className="font-label-semibold text-on-primary text-[12px] uppercase tracking-widest">
                Apply
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function FilterSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View className="mb-5">
      <Label className="mb-2 text-[11px] uppercase tracking-widest">
        {label}
      </Label>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

function FilterNoMatches() {
  return <Body className="text-[13px]">No matching filter buttons.</Body>;
}

function BrandCard({
  brand,
  onPress,
}: {
  brand: FashionBrand;
  onPress: () => void;
}) {
  const productCount = brand.productCount ?? 0;

  return (
    <Pressable
      onPress={onPress}
      className="w-52 overflow-hidden rounded-xl bg-surface-container-low active:opacity-90"
    >
      <View className="h-28 w-full items-center justify-center bg-white px-8">
        <View className="absolute h-16 w-16 items-center justify-center rounded-full bg-surface-container-low">
          <Text className="font-label-semibold text-primary text-[18px]">
            {brandInitials(brand.name)}
          </Text>
        </View>
        <Image
          source={{ uri: brand.logoUrl }}
          className="h-14 w-full"
          contentFit="contain"
        />
      </View>
      <View className="p-3">
        <Text
          className="font-headline text-on-surface text-[17px]"
          numberOfLines={1}
        >
          {brand.name}
        </Text>
        <Label className="mt-1 text-[10px]" numberOfLines={2}>
          {productCount > 0 ? `${productCount} products in Zoe` : "Routed in Zoe"}
        </Label>
      </View>
    </Pressable>
  );
}

function brandInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}
