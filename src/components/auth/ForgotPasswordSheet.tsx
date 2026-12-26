import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { getFriendlyAuthError } from "@/lib/passwordRecoveryRules";
import { keepwellTokens } from "@/theme/tokens";

export type ForgotPasswordSheetProps = {
  visible: boolean;
  /** Email typed on the Sign in form (prefilled). */
  initialEmail: string;
  onClose: () => void;
};

/**
 * Forgot password bottom sheet (v1.5 UI 3, Linen + Sage): calls
 * `supabase.auth.resetPasswordForEmail(email, { redirectTo })` via AuthContext
 * and shows a calm "check your inbox" confirmation. Errors are mapped through
 * `getFriendlyAuthError` (never raw auth strings).
 */
export function ForgotPasswordSheet({ visible, initialEmail, onClose }: ForgotPasswordSheetProps) {
  const { resetPassword } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setEmail(initialEmail);
    setSending(false);
    setSent(false);
    setErrorMessage(null);
  }, [visible]);

  const handleSend = async () => {
    if (sending) return;
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes("@")) {
      setErrorMessage("Enter a valid email address.");
      return;
    }
    setSending(true);
    setErrorMessage(null);
    try {
      const authError = await resetPassword(trimmed);
      if (authError) {
        setErrorMessage(getFriendlyAuthError(authError.message));
        return;
      }
      setSent(true);
    } catch (sendError) {
      setErrorMessage(
        getFriendlyAuthError(sendError instanceof Error ? sendError.message : null),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={MODAL_KAV_BEHAVIOR}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close forgot password"
          className="absolute inset-0"
        />
        <View
          className="overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              Reset password
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close forgot password"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
            showsVerticalScrollIndicator={false}
          >
            {errorMessage ? (
              <View className="mb-3 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={keepwellTokens.colors.error}
                />
                <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {sent ? (
              <>
                <View className="flex-row items-center rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
                  <Ionicons
                    name="mail-unread-outline"
                    size={18}
                    color={keepwellTokens.colors.primary}
                  />
                  <Text className="ml-2 flex-1 font-inter-medium text-sm text-primary">
                    Check your inbox for a reset link from Keepwell OS. Open it on this device to set a
                    new password.
                  </Text>
                </View>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Done"
                  className="mt-4 items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-base text-white">Done</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text className="font-inter-regular text-sm text-text-secondary">
                  Enter your account email and we&apos;ll send you a link to set a new password.
                </Text>
                <Text className="mt-3 font-inter-medium text-xs text-text-secondary">Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={keepwellTokens.colors.textSecondary}
                  accessibilityLabel="Email for password reset"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="send"
                  onSubmitEditing={() => void handleSend()}
                  className="mt-1.5 rounded-xl border border-border bg-canvas px-3 py-2.5 font-inter-regular text-base text-text-primary"
                />
                <Pressable
                  onPress={() => void handleSend()}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel="Send reset link"
                  className={cn(
                    "mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                    sending && "opacity-70",
                  )}
                >
                  {sending ? (
                    <ActivityIndicator color={keepwellTokens.colors.surface} />
                  ) : (
                    <Text className="font-inter-semibold text-base text-white">
                      Send reset link
                    </Text>
                  )}
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
