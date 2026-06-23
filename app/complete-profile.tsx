import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMemo, useState, type ComponentProps } from "react";
import type { ImagePickerAsset } from "expo-image-picker";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Body, Display, HeadlineItalic, LabelCaps } from "@/components/ui/Text";
import { Icon } from "@/components/ui/Icon";
import { ApiHttpError, useAuth, useRankHubCitiesQuery } from "@/lib/api";
import { DEFAULT_BOT_AVATAR_URL } from "@/lib/avatar";
import { pickImage, uploadAsset } from "@/lib/api/uploads";
import { cn } from "@/lib/cn";

const HANDLE_RX = /^[a-z0-9_.]{3,24}$/;

export default function CompleteProfileScreen() {
  const router = useRouter();
  const { user, token, completeProfile } = useAuth();
  const citiesQuery = useRankHubCitiesQuery();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [handle, setHandle] = useState(user?.handle ?? "");
  const [homeCityId, setHomeCityId] = useState(user?.homeCityId ?? "");
  const [topics, setTopics] = useState<string[]>(user?.interestTopics ?? []);
  const [avatarAsset, setAvatarAsset] = useState<ImagePickerAsset | null>(null);
  const initialUsesDefaultAvatar =
    !user?.avatarUrl || user.avatarUrl === DEFAULT_BOT_AVATAR_URL;
  const [useDefaultAvatar, setUseDefaultAvatar] = useState(
    initialUsesDefaultAvatar,
  );
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOk = useMemo(() => HANDLE_RX.test(handle.toLowerCase()), [handle]);
  const canSubmit =
    displayName.trim().length > 0 &&
    handleOk &&
    Boolean(homeCityId) &&
    !photoBusy &&
    !busy;

  const chooseAvatar = async () => {
    setPhotoBusy(true);
    setError(null);
    try {
      const picked = await pickImage({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.86,
      });
      if (picked) {
        setAvatarAsset(picked);
        setUseDefaultAvatar(false);
      }
    } catch (err) {
      setError(
        err instanceof ApiHttpError
          ? err.message
          : "Could not open your photo library. Try again.",
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      let avatarUrl =
        useDefaultAvatar || !user?.avatarUrl
          ? DEFAULT_BOT_AVATAR_URL
          : user.avatarUrl;
      if (avatarAsset) {
        if (!token) throw new Error("Not signed in");
        const uploaded = await uploadAsset(avatarAsset, "image", token);
        avatarUrl = uploaded.publicUrl;
      }
      await completeProfile({
        displayName: displayName.trim(),
        handle: handle.trim().toLowerCase(),
        avatarUrl,
        homeCityId,
        preferredCityId: homeCityId,
        discoveryLocationMode: "home_city",
        locationPermissionState: "unknown",
        interestTopics: topics,
      });
      router.replace("/(tabs)");
    } catch (err) {
      setError(
        err instanceof ApiHttpError
          ? err.message
          : "Could not save your profile. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 28,
            paddingTop: 56,
            paddingBottom: 48,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="mb-10">
            <LabelCaps className="text-primary mb-3">PROFILE</LabelCaps>
            <Display className="text-primary">
              Choose{"\n"}
              <HeadlineItalic className="text-[40px] leading-[44px] text-primary">
                your name.
              </HeadlineItalic>
            </Display>
            <Body className="mt-4 text-on-surface-variant text-[15px] leading-[22px]">
              This is how your saved products, followed brands, and discovery
              feed begin to feel like yours.
            </Body>
          </View>

          <View className="mb-10 items-center">
            <Pressable
              onPress={chooseAvatar}
              disabled={busy || photoBusy}
              accessibilityRole="button"
              accessibilityLabel={
                avatarAsset || (!useDefaultAvatar && user?.avatarUrl)
                  ? "Change profile photo"
                  : "Add profile photo"
              }
              className="active:opacity-80"
            >
              <View className="h-28 w-28 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-low">
                <Image
                  source={{
                    uri:
                      avatarAsset?.uri ??
                      (useDefaultAvatar
                        ? DEFAULT_BOT_AVATAR_URL
                        : user?.avatarUrl ?? DEFAULT_BOT_AVATAR_URL),
                  }}
                  style={{ width: 104, height: 104, borderRadius: 52 }}
                  contentFit="cover"
                  transition={160}
                />
                <View className="absolute bottom-1 right-1 h-9 w-9 items-center justify-center rounded-full border border-background bg-primary">
                  <Icon name="photo-camera" size={18} color="#FFF7F0" />
                </View>
              </View>
            </Pressable>
            <View className="mt-4 flex-row items-center gap-4">
              <Pressable
                onPress={chooseAvatar}
                disabled={busy || photoBusy}
                className="active:opacity-70"
              >
                <Body className="text-primary text-[13px] underline">
                  {avatarAsset || (!useDefaultAvatar && user?.avatarUrl)
                    ? "Change profile photo"
                    : photoBusy
                      ? "Opening photos..."
                      : "Add profile photo"}
                </Body>
              </Pressable>
              {avatarAsset || (!useDefaultAvatar && user?.avatarUrl) ? (
                <Pressable
                  onPress={() => {
                    setAvatarAsset(null);
                    setUseDefaultAvatar(true);
                  }}
                  disabled={busy}
                  className="active:opacity-70"
                >
                  <Body className="text-on-surface-variant text-[13px]">
                    Use default
                  </Body>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View className="gap-8">
            <Field
              label="DISPLAY NAME"
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Clara Vance"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
            />
            <Field
              label="HANDLE"
              value={handle}
              onChangeText={(v) => setHandle(v.toLowerCase())}
              placeholder="clara.v"
              autoCapitalize="none"
              autoComplete="username"
              textContentType="username"
            />
            {handle && !handleOk ? (
              <Body className="text-[#B3261E] text-[12px]">
                3-24 chars, lowercase letters, digits, . or _
              </Body>
            ) : null}

            <View>
              <LabelCaps className="text-primary mb-3">HOME CITY</LabelCaps>
              <View className="flex-row flex-wrap gap-2">
                {(citiesQuery.data?.cities ?? []).map((city) => (
                  <Pressable
                    key={city.id}
                    onPress={() => setHomeCityId(city.id)}
                    className={cn(
                      "rounded-full px-3.5 py-2 border",
                      homeCityId === city.id
                        ? "bg-primary border-primary"
                        : "bg-surface-container-low border-outline-variant/20",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-label uppercase tracking-widest text-[11px]",
                        homeCityId === city.id
                          ? "text-on-primary"
                          : "text-on-surface-variant",
                      )}
                    >
                      {city.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {!homeCityId ? (
                <Body className="mt-2 text-[12px] text-on-surface-variant">
                  Zoef can use city-level trends later, not precise GPS.
                </Body>
              ) : null}
            </View>

            <View>
              <LabelCaps className="text-primary mb-3">STYLE STARTERS</LabelCaps>
              <View className="flex-row flex-wrap gap-2">
                {TOPICS.map((topic) => {
                  const active = topics.includes(topic);
                  return (
                    <Pressable
                      key={topic}
                      onPress={() =>
                        setTopics((current) =>
                          active
                            ? current.filter((t) => t !== topic)
                            : [...current, topic].slice(0, 6),
                        )
                      }
                      className={cn(
                        "rounded-full px-3.5 py-2 border",
                        active
                          ? "bg-primary border-primary"
                          : "bg-surface-container-low border-outline-variant/20",
                      )}
                    >
                      <Text
                        className={cn(
                          "font-label uppercase tracking-widest text-[11px]",
                          active ? "text-on-primary" : "text-on-surface-variant",
                        )}
                      >
                        {topic}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {error ? (
            <View className="mt-6">
              <Body className="text-[#B3261E]">{error}</Body>
            </View>
          ) : null}

          <View className="mt-10">
            <Button
              label={busy ? "Saving..." : "Save profile"}
              onPress={submit}
              disabled={!canSubmit}
              full
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const TOPICS = [
  "tops",
  "dresses",
  "denim",
  "outerwear",
  "sneakers",
  "bags",
  "minimal",
  "streetwear",
  "workwear",
  "date night",
];

interface FieldProps extends ComponentProps<typeof TextInput> {
  label: string;
}

function Field({ label, ...input }: FieldProps) {
  return (
    <View>
      <LabelCaps className="text-primary mb-2">{label}</LabelCaps>
      <TextInput
        placeholderTextColor="#9A8E89"
        {...input}
        className="border-b border-outline-variant/40 pb-2 text-[18px] text-on-surface font-body"
        style={{ fontFamily: undefined }}
      />
    </View>
  );
}
