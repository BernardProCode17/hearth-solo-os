import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

/**
 * Small sign-out icon shown on the left side of the More header (v1.4).
 * Tapping it opens a brief in-app confirmation (works on web + native) before
 * calling `signOut()` and routing to `/sign-in`; errors surface inline.
 */
export function MoreSignOutButton() {
  const { user, signOut } = useAuth();
  const [visible, setVisible] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const openConfirm = () => {
    setError(null);
    setVisible(true);
  };

  const closeConfirm = () => {
    if (signingOut) return;
    setVisible(false);
    setError(null);
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    try {
      const authError = await signOut();
      if (authError) {
        setError(authError.message || "Could not sign out. Please try again.");
        return;
      }
      setVisible(false);
      router.replace("/sign-in");
    } catch (signOutError) {
      setError(
        signOutError instanceof Error && signOutError.message
          ? signOutError.message
          : "Could not sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={openConfirm}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        hitSlop={8}
        className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:bg-surface-secondary"
      >
        <Ionicons name="log-out-outline" size={18} color={hearthTokens.colors.textSecondary} />
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={closeConfirm}>
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
        >
          <Pressable
            onPress={closeConfirm}
            accessibilityRole="button"
            accessibilityLabel="Cancel sign out"
            className="absolute inset-0"
          />
          <View className="w-full max-w-[340px] rounded-2xl bg-surface p-5">
            <Text className="font-inter-semibold text-lg text-text-primary">
              Sign out of Hearth?
            </Text>
            <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
              You&apos;ll need to sign in again to get back to your household. Your data stays
              safely in the cloud.
            </Text>
            {error ? <InlineError message={error} className="mt-3" onDismiss={() => setError(null)} /> : null}
            <View className="mt-4 flex-row gap-2">
              <Pressable
                onPress={closeConfirm}
                disabled={signingOut}
                accessibilityRole="button"
                accessibilityLabel="Cancel sign out"
                className="flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-secondary">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSignOut()}
                disabled={signingOut}
                accessibilityRole="button"
                accessibilityLabel="Confirm sign out"
                className={cn(
                  "flex-1 flex-row items-center justify-center rounded-xl bg-error px-4 py-2.5 active:opacity-80",
                  signingOut && "opacity-70",
                )}
              >
                {signingOut ? (
                  <ActivityIndicator size="small" color={hearthTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-sm text-white">Sign out</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
