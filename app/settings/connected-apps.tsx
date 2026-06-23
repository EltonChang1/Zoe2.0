import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Body, Display, Label, LabelCaps } from "@/components/ui/Text";
import {
  useCompleteSpotifyConnect,
  useConnectedAccountsQuery,
  useDisconnectSpotify,
  useAuth,
  useStartSpotifyConnect,
} from "@/lib/api";

export default function ConnectedAppsScreen() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const connected = useConnectedAccountsQuery();
  const startSpotify = useStartSpotifyConnect();
  const completeSpotify = useCompleteSpotifyConnect();
  const disconnectSpotify = useDisconnectSpotify();
  const [busy, setBusy] = useState(false);

  const spotify = connected.data?.accounts.find((a) => a.provider === "spotify");
  const spotifyConfigured = connected.data?.spotifyConfigured ?? true;

  useEffect(() => {
    if (!isSignedIn) router.replace("/sign-in");
  }, [isSignedIn, router]);

  const connect = async () => {
    setBusy(true);
    try {
      const redirectUri = AuthSession.makeRedirectUri({
        scheme: "zoe",
        path: "spotify-auth",
      });
      const start = await startSpotify.mutateAsync({ redirectUri });
      const result = await WebBrowser.openAuthSessionAsync(
        start.authUrl,
        redirectUri,
      );
      if (result.type !== "success") return;
      const url = new URL(result.url);
      const error = url.searchParams.get("error");
      if (error) throw new Error(error);
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      if (!code || !state) throw new Error("Spotify did not return a code.");
      await completeSpotify.mutateAsync({ code, state });
    } catch (err) {
      Alert.alert(
        "Could not connect Spotify",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const disconnect = () => {
    Alert.alert(
      "Disconnect Spotify?",
      "Zoe will remove stored Spotify tokens. Existing posts and rankings keep their public Spotify links.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: () => disconnectSpotify.mutate(),
        },
      ],
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 py-4 flex-row items-center justify-between">
        <Pressable hitSlop={10} onPress={() => router.back()}>
          <Icon name="arrow-back" size={22} color="#55343B" />
        </Pressable>
        <Text className="font-display-italic text-primary text-[18px] tracking-tightest">
          Zoe
        </Text>
        <View className="w-6" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 24, paddingBottom: 80 }}
      >
        <LabelCaps>CONNECTED APPS</LabelCaps>
        <Display className="mt-2 text-[34px] leading-[38px]">
          Music should be one tap away.
        </Display>
        <Body className="mt-3 text-on-surface-variant">
          Connect Spotify so album and song rankings can open cleanly in Spotify.
          Zoe stores only the tokens needed to keep the connection alive.
        </Body>

        <View className="mt-8 rounded-xl bg-surface-container-low p-5 border border-outline-variant/20">
          <View className="flex-row items-center justify-between">
            <View>
              <LabelCaps className="text-primary">Spotify</LabelCaps>
              <Body className="mt-1">
                {spotify
                  ? spotify.displayName ?? spotify.email ?? "Connected"
                  : "Not connected"}
              </Body>
              {spotify?.market ? (
                <Label className="mt-1 text-[11px]">Market {spotify.market}</Label>
              ) : null}
            </View>
            {connected.isLoading ? (
              <ActivityIndicator color="#55343B" />
            ) : spotify ? (
              <Icon name="check-circle" size={24} color="#5F6F52" />
            ) : (
              <Icon name="music-note" size={24} color="#827475" />
            )}
          </View>

          <View className="mt-5">
            {spotify ? (
              <Button
                label={
                  disconnectSpotify.isPending ? "Disconnecting..." : "Disconnect"
                }
                variant="secondary"
                onPress={disconnect}
                disabled={disconnectSpotify.isPending}
                full
              />
            ) : (
              <Button
                label={busy ? "Opening Spotify..." : "Connect Spotify"}
                onPress={connect}
                disabled={busy || !spotifyConfigured}
                full
              />
            )}
          </View>

          {!spotifyConfigured ? (
            <Body className="mt-4 text-[#B3261E]">
              Spotify is not configured on this server yet.
            </Body>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
