import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { router } from "expo-router";

import { KeepwellMark } from "@/components/brand/KeepwellMark";
import { useAuth } from "@/context/AuthContext";
import { getFriendlyAuthError, parseRecoveryUrl } from "@/lib/passwordRecoveryRules";
import { keepwellTokens } from "@/theme/tokens";

/**
 * Auth callback route (v1.6.1, QA batch 1) — the redirect target for Google
 * OAuth and email-confirmation links:
 *   web     → http://localhost:8081/auth-callback?code=… (or #access_token=…)
 *   native  → keepwell://auth-callback?code=… (or #access_token=…)
 *   Expo Go → exp://…/--/auth-callback?code=…
 *
 * Exchanges the code/tokens for a session (`completeAuthCallbackFromUrl`) and
 * routes into the app (index → onboarding or Today). RLS is never bypassed:
 * no session = no data access, and the pending-confirmation preview stays
 * read-only until Supabase issues a real session.
 */
export default function AuthCallbackScreen() {
  const { completeAuthCallbackFromUrl } = useAuth();
  const handledUrl = useRef<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;

    const consume = async (url: string | null) => {
      if (!url || handledUrl.current === url) return;
      const params = parseRecoveryUrl(url);
      if (!params.accessToken && !params.code && !params.errorDescription) return;
      handledUrl.current = url;
      const result = await completeAuthCallbackFromUrl(url);
      if (!active) return;
      if (result) {
        setErrorMessage(getFriendlyAuthError(result.message));
        return;
      }
      setFinished(true);
      router.replace("/");
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      void consume(window.location.href);
    }
    void Linking.getInitialURL().then(consume);
    const subscription = Linking.addEventListener("url", ({ url }) => {
      void consume(url);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [completeAuthCallbackFromUrl]);

  return (
    <View className="flex-1 items-center justify-center bg-canvas px-6">
      <View className="h-16 w-16 items-center justify-center rounded-3xl border border-border bg-surface">
        <KeepwellMark size={32} tone="sage" />
      </View>

      {errorMessage ? (
        <>
          <View className="mt-5 w-full flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
            <Ionicons name="alert-circle-outline" size={18} color={keepwellTokens.colors.error} />
            <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">{errorMessage}</Text>
          </View>
          <Pressable
            onPress={() => router.replace("/sign-in")}
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            className="mt-4 w-full items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80"
          >
            <Text className="font-inter-semibold text-base text-white">Back to sign in</Text>
          </Pressable>
        </>
      ) : finished ? (
        <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
          Signed in — opening your home…
        </Text>
      ) : (
        <>
          <ActivityIndicator className="mt-5" color={keepwellTokens.colors.primary} />
          <Text className="mt-3 font-inter-medium text-sm text-text-secondary">
            Finishing sign-in…
          </Text>
        </>
      )}
    </View>
  );
}
