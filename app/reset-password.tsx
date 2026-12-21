import { useEffect, useRef, useState } from "react";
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
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HearthMark } from "@/components/brand/HearthMark";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import {
  MIN_NEW_PASSWORD_LENGTH,
  getFriendlyAuthError,
  parseRecoveryUrl,
  validateNewPassword,
} from "@/lib/passwordRecoveryRules";
import { hearthTokens } from "@/theme/tokens";

/**
 * Account recovery — "Set new password" (v1.5 UI 3, Linen + Sage).
 * Reached from the reset email deep link (`hearth://reset-password#access_token=…`
 * or `?code=…`) or after the `PASSWORD_RECOVERY` auth event. Consumes the link
 * once, validates the new password (length + match), calls
 * `supabase.auth.updateUser({ password })` via AuthContext, and shows a calm
 * success state with "Enter Today".
 */
export default function ResetPasswordScreen() {
  const {
    user,
    initializing,
    passwordRecovery,
    updatePassword,
    completeRecoveryFromUrl,
    clearPasswordRecovery,
  } = useAuth();
  const insets = useSafeAreaInsets();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const handledUrl = useRef<string | null>(null);

  // Consume the recovery deep link once (cold start + while the app is open).
  useEffect(() => {
    let active = true;
    const consume = async (url: string | null) => {
      if (!url || handledUrl.current === url) return;
      const params = parseRecoveryUrl(url);
      if (!params.accessToken && !params.code && !params.errorDescription) return;
      handledUrl.current = url;
      const result = await completeRecoveryFromUrl(url);
      if (!active) return;
      if (result) setErrorMessage(getFriendlyAuthError(result.message));
    };
    void Linking.getInitialURL().then(consume);
    const subscription = Linking.addEventListener("url", ({ url }) => {
      void consume(url);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [completeRecoveryFromUrl]);

  const handleSubmit = async () => {
    if (submitting) return;
    const validation = validateNewPassword(password, confirm);
    if (!validation.ok) {
      setErrorMessage(validation.error);
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const authError = await updatePassword(password);
      if (authError) {
        setErrorMessage(getFriendlyAuthError(authError.message));
        return;
      }
      setDone(true);
    } catch (submitError) {
      setErrorMessage(
        getFriendlyAuthError(submitError instanceof Error ? submitError.message : null),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterApp = () => {
    clearPasswordRecovery();
    router.replace("/");
  };

  const handleBackToSignIn = () => {
    clearPasswordRecovery();
    router.replace("/sign-in");
  };

  const hasRecoverySession = passwordRecovery || Boolean(user);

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
            <Text className="mt-4 font-inter-bold text-2xl text-text-primary">
              Set new password
            </Text>
            <Text className="mt-1 text-center font-inter-regular text-sm text-text-secondary">
              Choose a new password for your Hearth account.
            </Text>
          </View>

          {errorMessage ? (
            <View className="mt-6 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
              <Ionicons name="alert-circle-outline" size={18} color={hearthTokens.colors.error} />
              <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {done ? (
            <View className="mt-6 rounded-2xl border border-border bg-surface p-4">
              <View className="flex-row items-center">
                <Ionicons
                  name="checkmark-circle-outline"
                  size={22}
                  color={hearthTokens.colors.success}
                />
                <Text className="ml-2 flex-1 font-inter-semibold text-base text-text-primary">
                  Password updated
                </Text>
              </View>
              <Text className="mt-2 font-inter-regular text-sm text-text-secondary">
                You&apos;re signed in — your new password is active from now on.
              </Text>
              <Pressable
                onPress={handleEnterApp}
                accessibilityRole="button"
                accessibilityLabel="Enter Today"
                className="mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-base text-white">Enter Today</Text>
              </Pressable>
            </View>
          ) : !initializing && !hasRecoverySession ? (
            <View className="mt-6 rounded-2xl border border-border bg-surface p-4">
              <Text className="font-inter-semibold text-base text-text-primary">
                Open the reset link from your email
              </Text>
              <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
                This screen needs the link from your password reset email. Request a new one from
                Sign in if it expired.
              </Text>
              <Pressable
                onPress={handleBackToSignIn}
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                className="mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-base text-white">Back to sign in</Text>
              </Pressable>
            </View>
          ) : (
            <View className="mt-6 rounded-2xl border border-border bg-surface p-4">
              <Text className="font-inter-medium text-xs text-text-secondary">New password</Text>
              <View className="mt-1.5 flex-row items-center rounded-xl border border-border bg-canvas px-3">
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder={`At least ${MIN_NEW_PASSWORD_LENGTH} characters`}
                  placeholderTextColor={hearthTokens.colors.textSecondary}
                  accessibilityLabel="New password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  className="flex-1 py-2.5 font-inter-regular text-base text-text-primary"
                />
                <Pressable
                  onPress={() => setShowPassword((current) => !current)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Hide passwords" : "Show passwords"}
                  hitSlop={8}
                  className="active:opacity-70"
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={hearthTokens.colors.textSecondary}
                  />
                </Pressable>
              </View>

              <Text className="mt-3 font-inter-medium text-xs text-text-secondary">
                Confirm new password
              </Text>
              <TextInput
                value={confirm}
                onChangeText={setConfirm}
                placeholder="Type it again"
                placeholderTextColor={hearthTokens.colors.textSecondary}
                accessibilityLabel="Confirm new password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                className="mt-1.5 rounded-xl border border-border bg-canvas px-3 py-2.5 font-inter-regular text-base text-text-primary"
              />

              <Pressable
                onPress={handleSubmit}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Update password"
                className={cn(
                  "mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                  submitting && "opacity-70",
                )}
              >
                {submitting ? (
                  <ActivityIndicator color={hearthTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-base text-white">Update password</Text>
                )}
              </Pressable>
            </View>
          )}

          <Pressable
            onPress={handleBackToSignIn}
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            hitSlop={6}
            className="mt-6 items-center py-2 active:opacity-70"
          >
            <Text className="font-inter-semibold text-sm text-primary">Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

