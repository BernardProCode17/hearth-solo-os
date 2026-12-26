import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { getFriendlyAuthError } from "@/lib/passwordRecoveryRules";
import { keepwellTokens } from "@/theme/tokens";

/**
 * Non-blocking "Confirm your email" reminder (v1.6.1, QA batch 1).
 *
 * Shown on Today, Settings and Profile only while a sign-up is waiting on
 * email confirmation (no session yet). Nothing is blocked — the user can
 * explore the app in read-only preview mode; Supabase RLS still denies every
 * write until a real session exists. Disappears automatically once the
 * confirmation link / Google sign-in produces a session.
 */
export function ConfirmEmailBanner() {
  const { user, pendingConfirmationEmail, resendConfirmationEmail, clearPendingConfirmationEmail } =
    useAuth();
  const [hidden, setHidden] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (hidden || user || !pendingConfirmationEmail) return null;

  const handleResend = async () => {
    if (sending) return;
    setSending(true);
    setNotice(null);
    setErrorMessage(null);
    try {
      const authError = await resendConfirmationEmail(pendingConfirmationEmail);
      if (authError) {
        setErrorMessage(getFriendlyAuthError(authError.message));
        return;
      }
      setNotice("Sent again — check your inbox.");
    } catch (resendError) {
      setErrorMessage(
        getFriendlyAuthError(resendError instanceof Error ? resendError.message : null),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="mb-3 rounded-2xl border border-warning bg-warning-soft px-3 py-3">
      <View className="flex-row items-start">
        <Ionicons name="mail-unread-outline" size={18} color={keepwellTokens.colors.warning} />
        <View className="ml-2 flex-1">
          <Text className="font-inter-semibold text-sm text-warning">Confirm your email</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            We sent a confirmation link to {pendingConfirmationEmail}. Your data saves once you
            confirm — you can keep looking around while you wait.
          </Text>
        </View>
        <Pressable
          onPress={() => setHidden(true)}
          accessibilityRole="button"
          accessibilityLabel="Dismiss confirm email reminder"
          hitSlop={8}
          className="ml-1 active:opacity-70"
        >
          <Ionicons name="close" size={18} color={keepwellTokens.colors.textSecondary} />
        </Pressable>
      </View>

      {notice ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{notice}</Text>
      ) : null}
      {errorMessage ? (
        <Text className="mt-2 font-inter-medium text-xs text-error">{errorMessage}</Text>
      ) : null}

      <View className="mt-2.5 flex-row items-center gap-2">
        <Pressable
          onPress={() => void handleResend()}
          disabled={sending}
          accessibilityRole="button"
          accessibilityLabel="Resend confirmation email"
          className={cn(
            "flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80",
            sending && "opacity-70",
          )}
        >
          {sending ? (
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          ) : (
            <Text className="font-inter-semibold text-xs text-primary">Resend email</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => router.push("/sign-in")}
          accessibilityRole="button"
          accessibilityLabel="Go to sign in"
          className="flex-1 items-center justify-center rounded-xl bg-primary px-3 py-2 active:opacity-80"
        >
          <Text className="font-inter-semibold text-xs text-white">Sign in</Text>
        </Pressable>
        <Pressable
          onPress={() => void clearPendingConfirmationEmail()}
          accessibilityRole="button"
          accessibilityLabel="Use a different email"
          hitSlop={6}
          className="px-1 py-2 active:opacity-70"
        >
          <Text className="font-inter-semibold text-xs text-text-secondary">Change</Text>
        </Pressable>
      </View>
    </View>
  );
}
