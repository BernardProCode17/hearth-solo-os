import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeepwellMark } from "@/components/brand/KeepwellMark";
import { ForgotPasswordSheet } from "@/components/auth/ForgotPasswordSheet";
import { LegalFooterLinks } from "@/components/legal/LegalFooterLinks";
import { SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { trackSignInCompleted, trackSignUpCompleted } from "@/lib/analytics";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { getFriendlyAuthError } from "@/lib/passwordRecoveryRules";
import { keepwellTokens } from "@/theme/tokens";

type AuthMode = "sign-in" | "sign-up";

const MODE_OPTIONS: { value: AuthMode; label: string }[] = [
  { value: "sign-in", label: "Sign in" },
  { value: "sign-up", label: "Create account" },
];

/**
 * Auth gate (stack route, not one of the feature screens), restyled for the
 * v1.5 "Linen + Sage" system: Warm Linen canvas, geometric sage Keepwell OS mark,
 * Sign in | Create account segmented toggle, calm hairline inputs, sage CTA.
 * Uses the existing AuthContext email methods; once signed in, `app/index.tsx`
 * routes to /onboarding when home_profile.onboarding_completed is false, else
 * /today.
 */
export default function SignInScreen() {
  const {
    user,
    initializing,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    pendingConfirmationEmail,
    setPendingConfirmationEmail,
    clearPendingConfirmationEmail,
    resendConfirmationEmail,
  } = useAuth();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [forgotVisible, setForgotVisible] = useState(false);
  /** Email awaiting confirmation from a sign-up on this screen (mirrors AuthContext). */
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [pendingError, setPendingError] = useState<string | null>(null);

  if (!initializing && user) {
    return <Redirect href="/" />;
  }

  /** Non-blocking "confirm your email" state (v1.6.1). */
  const confirmationEmail = pendingEmail ?? pendingConfirmationEmail;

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
      if (mode === "sign-in") {
        const authError = await signInWithEmail(trimmedEmail, password);
        if (authError) {
          setErrorMessage(getFriendlyAuthError(authError.message));
        } else {
          trackSignInCompleted("email");
        }
        return;
      }

      const result = await signUpWithEmail(trimmedEmail, password);
      if (result.error) {
        setErrorMessage(getFriendlyAuthError(result.error.message));
        return;
      }
      if (result.needsEmailConfirmation) {
        // Email confirmation is ON in Supabase: no session yet. Keep the user
        // moving (non-blocking) — onboarding/app stay reachable in preview mode.
        await setPendingConfirmationEmail(trimmedEmail);
        setPendingEmail(trimmedEmail);
        setPendingNotice(null);
        setPendingError(null);
      } else {
        trackSignUpCompleted("email");
      }
    } catch (submitError) {
      setErrorMessage(
        getFriendlyAuthError(submitError instanceof Error ? submitError.message : null),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (googleSubmitting || submitting) return;
    setGoogleSubmitting(true);
    setErrorMessage(null);
    setInfoMessage(null);
    try {
      const googleError = await signInWithGoogle();
      if (googleError) {
        setErrorMessage(getFriendlyAuthError(googleError.message));
      }
    } catch (googleFailure) {
      setErrorMessage(
        getFriendlyAuthError(googleFailure instanceof Error ? googleFailure.message : null),
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!confirmationEmail || resending) return;
    setResending(true);
    setPendingNotice(null);
    setPendingError(null);
    try {
      const authError = await resendConfirmationEmail(confirmationEmail);
      if (authError) {
        setPendingError(getFriendlyAuthError(authError.message));
        return;
      }
      setPendingNotice("Sent again — check your inbox.");
    } catch (resendError) {
      setPendingError(
        getFriendlyAuthError(resendError instanceof Error ? resendError.message : null),
      );
    } finally {
      setResending(false);
    }
  };

  const handleConfirmedSignIn = () => {
    setPendingEmail(null);
    setPendingNotice(null);
    setPendingError(null);
    setErrorMessage(null);
    setMode("sign-in");
    setInfoMessage("Confirmed your email? Sign in with the password you chose.");
  };

  const handleUseAnotherEmail = () => {
    void clearPendingConfirmationEmail();
    setPendingEmail(null);
    setPendingNotice(null);
    setPendingError(null);
    setErrorMessage(null);
    setMode("sign-up");
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: insets.top + 36,
          paddingBottom: insets.bottom + 24,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={KEYBOARD_DISMISS_MODE}
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center">
          <View className="h-20 w-20 items-center justify-center rounded-3xl border border-border bg-surface">
            <KeepwellMark size={40} tone="sage" />
          </View>
          <Text className="mt-4 font-inter-bold text-2xl text-text-primary">Keepwell OS</Text>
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

        {confirmationEmail ? (
          <View className="mt-6 rounded-2xl border border-primary bg-primary-soft p-4">
            <View className="flex-row items-center">
              <Ionicons
                name="mail-unread-outline"
                size={18}
                color={keepwellTokens.colors.primary}
              />
              <Text className="ml-2 font-inter-semibold text-base text-primary">
                Confirm your email
              </Text>
            </View>
            <Text className="mt-2 font-inter-regular text-sm text-text-primary">
              We sent a confirmation link to {confirmationEmail}. You can keep going — nothing is
              saved to your account until you confirm.
            </Text>
            {pendingNotice ? (
              <Text className="mt-2 font-inter-medium text-xs text-success">{pendingNotice}</Text>
            ) : null}
            {pendingError ? (
              <Text className="mt-2 font-inter-medium text-xs text-error">{pendingError}</Text>
            ) : null}

            <Pressable
              onPress={() => void handleResend()}
              disabled={resending}
              accessibilityRole="button"
              accessibilityLabel="Resend confirmation email"
              className={cn(
                "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
                resending && "opacity-70",
              )}
            >
              {resending ? (
                <ActivityIndicator color={keepwellTokens.colors.primary} />
              ) : (
                <Text className="font-inter-semibold text-sm text-primary">Resend email</Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleConfirmedSignIn}
              accessibilityRole="button"
              accessibilityLabel="I have confirmed my email, sign in"
              className="mt-2.5 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80"
            >
              <Text className="font-inter-semibold text-base text-white">
                I&apos;ve confirmed — sign in
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/onboarding")}
              accessibilityRole="button"
              accessibilityLabel="Continue to Home Setup while you wait"
              className="mt-3 items-center py-1.5 active:opacity-70"
            >
              <Text className="font-inter-semibold text-sm text-primary">
                Continue to Home Setup while you wait
              </Text>
            </Pressable>
            <Text className="mt-1 text-center font-inter-regular text-[11px] text-text-secondary">
              Preview mode only — your Home Setup is saved after you confirm and sign in.
            </Text>

            <Pressable
              onPress={handleUseAnotherEmail}
              accessibilityRole="button"
              accessibilityLabel="Use a different email"
              className="mt-3 items-center py-1 active:opacity-70"
            >
              <Text className="font-inter-semibold text-xs text-text-secondary">
                Use a different email
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View className="mt-6">
              <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={handleModeChange} />
            </View>

            {errorMessage ? (
              <View className="mt-4 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={keepwellTokens.colors.error}
                />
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
                  color={keepwellTokens.colors.primary}
                />
                <Text className="ml-2 flex-1 font-inter-medium text-sm text-primary">
                  {infoMessage}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => void handleGoogle()}
              disabled={googleSubmitting || submitting}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              className={cn(
                "mt-5 flex-row items-center justify-center rounded-xl border border-border-strong bg-surface px-5 py-3 active:opacity-80",
                (googleSubmitting || submitting) && "opacity-70",
              )}
            >
              {googleSubmitting ? (
                <ActivityIndicator color={keepwellTokens.colors.textPrimary} />
              ) : (
                <>
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color={keepwellTokens.colors.textPrimary}
                  />
                  <Text className="ml-2 font-inter-semibold text-base text-text-primary">
                    Continue with Google
                  </Text>
                </>
              )}
            </Pressable>

            <View className="my-4 flex-row items-center">
              <View className="h-px flex-1 bg-border" />
              <Text className="mx-3 font-inter-medium text-xs text-text-secondary">or</Text>
              <View className="h-px flex-1 bg-border" />
            </View>

            <View className="rounded-2xl border border-border bg-surface p-4">
              <Text className="font-inter-medium text-xs text-text-secondary">Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={keepwellTokens.colors.textSecondary}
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
                placeholderTextColor={keepwellTokens.colors.textSecondary}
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
                  <ActivityIndicator color={keepwellTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-base text-white">
                    {mode === "sign-in" ? "Sign in" : "Create account"}
                  </Text>
                )}
              </Pressable>
            </View>
          </>
        )}

        <LegalFooterLinks />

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
              <Ionicons name="construct-outline" size={16} color={keepwellTokens.colors.primary} />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                Preview onboarding
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <ForgotPasswordSheet
        visible={forgotVisible}
        initialEmail={email}
        onClose={() => setForgotVisible(false)}
      />
    </View>
  );
}

