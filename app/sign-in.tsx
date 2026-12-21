import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HearthMark } from "@/components/brand/HearthMark";
import { ForgotPasswordSheet } from "@/components/auth/ForgotPasswordSheet";
import { SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { getFriendlyAuthError } from "@/lib/passwordRecoveryRules";
import { hearthTokens } from "@/theme/tokens";

type AuthMode = "sign-in" | "sign-up";

const MODE_OPTIONS: { value: AuthMode; label: string }[] = [
  { value: "sign-in", label: "Sign in" },
  { value: "sign-up", label: "Create account" },
];

/**
 * Auth gate (stack route, not one of the feature screens), restyled for the
 * v1.5 "Linen + Sage" system: Warm Linen canvas, geometric sage Hearth mark,
 * Sign in | Create account segmented toggle, calm hairline inputs, sage CTA.
 * Uses the existing AuthContext email methods; once signed in, `app/index.tsx`
 * routes to /onboarding when home_profile.onboarding_completed is false, else
 * /today.
 */
export default function SignInScreen() {
  const { user, initializing, signInWithEmail, signUpWithEmail } = useAuth();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [forgotVisible, setForgotVisible] = useState(false);

  if (!initializing && user) {
    return <Redirect href="/" />;
  }

  const handleModeChange = (next: AuthMode) => {
    if (submitting || next === mode) return;
    setMode(next);
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleSubmit = async () => {
    if (submitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail.includes("@")) {
      setErrorMessage("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const authError =
        mode === "sign-in"
          ? await signInWithEmail(trimmedEmail, password)
          : await signUpWithEmail(trimmedEmail, password);

      if (authError) {
        setErrorMessage(getFriendlyAuthError(authError.message));
        return;
      }

      if (mode === "sign-up") {
        setInfoMessage(
          "Account created. If email confirmation is enabled, check your inbox and then sign in.",
        );
      }
    } catch (submitError) {
      setErrorMessage(
        getFriendlyAuthError(submitError instanceof Error ? submitError.message : null),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: insets.top + 36,
            paddingBottom: insets.bottom + 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center">
            <View className="h-20 w-20 items-center justify-center rounded-3xl border border-border bg-surface">
              <HearthMark size={40} tone="sage" />
            </View>
            <Text className="mt-4 font-inter-bold text-2xl text-text-primary">Hearth</Text>
            <Text
              className="mt-1 font-inter-semibold text-[11px] uppercase text-text-secondary"
              style={{ letterSpacing: 1.6 }}
            >
              Solo OS
            </Text>
          </View>

          <Text className="mt-8 text-center font-inter-semibold text-xl text-text-primary">
            {mode === "sign-in" ? "Welcome back" : "Create your account"}
          </Text>
          <Text className="mt-1 text-center font-inter-regular text-sm text-text-secondary">
            Sign in to save your home setup and keep tasks, supplies, and bills in sync.
          </Text>

          <View className="mt-6">
            <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={handleModeChange} />
          </View>

          {errorMessage ? (
            <View className="mt-4 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
              <Ionicons name="alert-circle-outline" size={18} color={hearthTokens.colors.error} />
              <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {infoMessage ? (
            <View className="mt-4 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={hearthTokens.colors.primary}
              />
              <Text className="ml-2 flex-1 font-inter-medium text-sm text-primary">
                {infoMessage}
              </Text>
            </View>
          ) : null}

          <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
            <Text className="font-inter-medium text-xs text-text-secondary">Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={hearthTokens.colors.textSecondary}
              accessibilityLabel="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              className="mt-1.5 rounded-xl border border-border bg-canvas px-3 py-2.5 font-inter-regular text-base text-text-primary"
            />

            <Text className="mt-3 font-inter-medium text-xs text-text-secondary">Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={mode === "sign-in" ? "Your password" : "At least 6 characters"}
              placeholderTextColor={hearthTokens.colors.textSecondary}
              accessibilityLabel="Password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              className="mt-1.5 rounded-xl border border-border bg-canvas px-3 py-2.5 font-inter-regular text-base text-text-primary"
            />

            {mode === "sign-in" ? (
              <Pressable
                onPress={() => {
                  setErrorMessage(null);
                  setForgotVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                hitSlop={8}
                className="mt-2 self-end py-1 active:opacity-70"
              >
                <Text className="font-inter-semibold text-xs text-primary">Forgot password?</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={mode === "sign-in" ? "Sign in" : "Create account"}
              className={cn(
                "mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                submitting && "opacity-70",
              )}
            >
              {submitting ? (
                <ActivityIndicator color={hearthTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">
                  {mode === "sign-in" ? "Sign in" : "Create account"}
                </Text>
              )}
            </Pressable>
          </View>

          {__DEV__ ? (
            <View className="mt-8 rounded-2xl border border-border bg-surface p-4">
              <Text className="font-inter-semibold text-sm text-text-secondary">Dev tools</Text>
              <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                Walk through the Home Setup wizard without an account. Nothing is saved to
                Supabase.
              </Text>
              <Pressable
                onPress={() => router.push("/onboarding")}
                accessibilityRole="button"
                accessibilityLabel="Preview onboarding without an account"
                className="mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80"
              >
                <Ionicons name="construct-outline" size={16} color={hearthTokens.colors.primary} />
                <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                  Preview onboarding
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ForgotPasswordSheet
        visible={forgotVisible}
        initialEmail={email}
        onClose={() => setForgotVisible(false)}
      />
    </View>
  );
}

