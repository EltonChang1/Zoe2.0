import * as AppleAuthentication from "expo-apple-authentication";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";

import { Body } from "@/components/ui/Text";
import { ApiHttpError, useAuth } from "@/lib/api";
import { cn } from "@/lib/cn";

WebBrowser.maybeCompleteAuthSession();

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const missingGoogleWebClientId = "missing-google-web-client-id";
const missingGoogleIosClientId = "missing-google-ios-client-id";
const missingGoogleAndroidClientId = "missing-google-android-client-id";

export function SocialAuthButtons({
  mode,
  onSuccess,
}: {
  mode: "sign-in" | "sign-up";
  onSuccess: (result: { onboardingRequired: boolean }) => void;
}) {
  const { signInWithGoogle, signInWithApple } = useAuth();
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  const googleConfigured = Boolean(
    Platform.select({
      ios: googleIosClientId,
      android: googleAndroidClientId,
      default: googleWebClientId,
    }),
  );

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    AppleAuthentication.isAvailableAsync()
      .then(setAppleAvailable)
      .catch(() => setAppleAvailable(false));
  }, []);

  const handleApple = async () => {
    if (busy) return;
    setBusy("apple");
    setError(null);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        throw new Error("Apple did not return an identity token.");
      }
      const displayName = [
        credential.fullName?.givenName,
        credential.fullName?.familyName,
      ].filter(Boolean).join(" ");
      const result = await signInWithApple({
        idToken: credential.identityToken,
        displayName: displayName || undefined,
      });
      onSuccess(result);
    } catch (err) {
      const code = err && typeof err === "object"
        ? (err as { code?: string }).code
        : undefined;
      if (code === "ERR_REQUEST_CANCELED") {
        return;
      }
      setError(messageFor(err, "Apple sign-in failed. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="gap-3">
      {googleConfigured ? (
        <GoogleIdTokenSignIn
          mode={mode}
          busy={busy}
          setBusy={setBusy}
          setError={setError}
          signInWithGoogle={signInWithGoogle}
          onSuccess={onSuccess}
        />
      ) : (
        <SocialButton
          label={mode === "sign-up" ? "Continue with Google" : "Sign in with Google"}
          mark="G"
          onPress={() =>
            setError(
              "Google sign-in is not configured. Set the EXPO_PUBLIC_GOOGLE_*_CLIENT_ID for this platform in .env (see .env.example).",
            )
          }
          disabled={Boolean(busy)}
          busy={false}
        />
      )}
      {Platform.OS === "ios" && appleAvailable ? (
        <SocialButton
          label={mode === "sign-up" ? "Continue with Apple" : "Sign in with Apple"}
          mark=""
          onPress={handleApple}
          disabled={Boolean(busy)}
          busy={busy === "apple"}
        />
      ) : null}
      {error ? <Body className="text-[#B3261E]">{error}</Body> : null}
    </View>
  );
}

function GoogleIdTokenSignIn({
  mode,
  busy,
  setBusy,
  setError,
  signInWithGoogle,
  onSuccess,
}: {
  mode: "sign-in" | "sign-up";
  busy: "google" | "apple" | null;
  setBusy: (v: "google" | "apple" | null) => void;
  setError: (v: string | null) => void;
  signInWithGoogle: (args: { idToken: string }) => Promise<{ onboardingRequired: boolean }>;
  onSuccess: (result: { onboardingRequired: boolean }) => void;
}) {
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: googleWebClientId || missingGoogleWebClientId,
    iosClientId: googleIosClientId || missingGoogleIosClientId,
    androidClientId: googleAndroidClientId || missingGoogleAndroidClientId,
    selectAccount: true,
  });

  const handleGoogle = async () => {
    if (!request || busy) {
      setError("Google sign-in is not ready yet.");
      return;
    }
    setBusy("google");
    setError(null);
    try {
      const response = await promptAsync();
      if (response.type !== "success") return;
      const idToken = response.params.id_token;
      if (!idToken) throw new Error("Google did not return an identity token.");
      const result = await signInWithGoogle({ idToken });
      onSuccess(result);
    } catch (err) {
      setError(messageFor(err, "Google sign-in failed. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SocialButton
      label={mode === "sign-up" ? "Continue with Google" : "Sign in with Google"}
      mark="G"
      onPress={handleGoogle}
      disabled={Boolean(busy)}
      busy={busy === "google"}
    />
  );
}

function SocialButton({
  label,
  mark,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  mark: string;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={cn(
        "h-12 flex-row items-center justify-center rounded-[2px] border border-outline-variant/35 bg-white active:opacity-80",
        disabled && "opacity-70",
      )}
    >
      {busy ? (
        <ActivityIndicator color="#55343B" />
      ) : (
        <>
          <Text className="mr-3 text-[18px] text-on-surface font-body">{mark}</Text>
          <Text className="font-label-semibold text-on-surface text-[13px]">
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function messageFor(err: unknown, fallback: string) {
  if (err instanceof ApiHttpError) return err.message;
  if (err instanceof Error) return err.message;
  return fallback;
}
