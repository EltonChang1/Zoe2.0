import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View, Text } from "react-native";

import { Body, Display, LabelCaps } from "@/components/ui/Text";
import { getObject } from "@/data/objects";
import { gradients } from "@/theme/tokens";

export type PairwisePickedObject = {
  id: string;
  title: string;
  subtitle?: string;
  heroImage: string;
};

export function usePairwiseInsertion() {
  const [lo, setLo] = useState(0);
  const [hi, setHi] = useState(0);
  const [mid, setMid] = useState(0);
  const [insertIndex, setInsertIndex] = useState<number | null>(null);

  const reset = useCallback(() => {
    setLo(0);
    setHi(0);
    setMid(0);
    setInsertIndex(null);
  }, []);

  const start = useCallback((entriesCount: number) => {
    if (entriesCount === 0) {
      setInsertIndex(0);
      return 0;
    }
    setLo(0);
    setHi(entriesCount - 1);
    setMid(Math.floor(entriesCount / 2));
    setInsertIndex(null);
    return null;
  }, []);

  const answer = useCallback(
    (newIsBetter: boolean) => {
      if (newIsBetter) {
        if (mid === lo) {
          setInsertIndex(mid);
          return mid;
        }
        const nextHi = mid - 1;
        setHi(nextHi);
        setMid(Math.floor((lo + nextHi) / 2));
        return null;
      }

      if (mid === hi) {
        const nextInsertIndex = mid + 1;
        setInsertIndex(nextInsertIndex);
        return nextInsertIndex;
      }
      const nextLo = mid + 1;
      setLo(nextLo);
      setMid(Math.floor((nextLo + hi) / 2));
      return null;
    },
    [hi, lo, mid],
  );

  const tie = useCallback(() => {
    const nextInsertIndex = mid + 1;
    setInsertIndex(nextInsertIndex);
    return nextInsertIndex;
  }, [mid]);

  return useMemo(
    () => ({
      lo,
      hi,
      mid,
      insertIndex,
      setInsertIndex,
      start,
      answer,
      tie,
      reset,
    }),
    [answer, hi, insertIndex, lo, mid, reset, start, tie],
  );
}

export function PairwiseCompareStep({
  picked,
  midObjectId,
  midRank,
  onAnswer,
  onTie,
  eyebrow = "Step three",
  title = "Which one is better?",
  body = "We will narrow the exact rank in a few taps. Be honest - your list is yours.",
}: {
  picked: PairwisePickedObject;
  midObjectId?: string;
  midRank: number;
  onAnswer: (newIsBetter: boolean) => void;
  onTie: () => void;
  eyebrow?: string;
  title?: string;
  body?: string;
}) {
  const against = midObjectId ? getObject(midObjectId) : null;

  if (!against) {
    return (
      <View className="py-16 items-center">
        <ActivityIndicator color="#55343B" />
      </View>
    );
  }

  return (
    <View>
      <LabelCaps>{eyebrow}</LabelCaps>
      <Display className="mt-2 text-[32px] leading-[36px]">{title}</Display>
      <Body className="mt-3">{body}</Body>

      <View className="mt-8 flex-row gap-3">
        <CompareCard
          heroImage={picked.heroImage}
          title={picked.title}
          subtitle={picked.subtitle}
          label="The new one"
          onPress={() => onAnswer(true)}
          gradient
        />
        <CompareCard
          heroImage={against.heroImage}
          title={against.title}
          subtitle={against.subtitle}
          label={`Currently #${midRank}`}
          onPress={() => onAnswer(false)}
        />
      </View>

      <View className="mt-6 items-center">
        <Pressable onPress={onTie} className="py-3 active:opacity-70">
          <Text className="font-label text-secondary text-[13px] underline decoration-secondary/40">
            About the same
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function CompareCard({
  heroImage,
  title,
  subtitle,
  label,
  onPress,
  gradient,
}: {
  heroImage: string;
  title: string;
  subtitle?: string;
  label: string;
  onPress: () => void;
  gradient?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-1 rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant/20 active:opacity-85"
      style={{
        shadowColor: "#1B1C1A",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.06,
        shadowRadius: 24,
      }}
    >
      <View className="relative">
        <Image
          source={{ uri: heroImage }}
          style={{ aspectRatio: 3 / 4 }}
          contentFit="cover"
        />
        {gradient && (
          <LinearGradient
            colors={gradients.primaryCTA}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 2,
            }}
          >
            <Text className="font-label-semibold text-on-primary uppercase tracking-widest text-[9px]">
              New
            </Text>
          </LinearGradient>
        )}
      </View>
      <View className="p-3">
        <LabelCaps>{label}</LabelCaps>
        <Text className="font-headline text-on-surface text-[16px] mt-1">
          {title}
        </Text>
        {subtitle && (
          <Text className="font-body text-on-surface-variant text-[12px] mt-0.5">
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
