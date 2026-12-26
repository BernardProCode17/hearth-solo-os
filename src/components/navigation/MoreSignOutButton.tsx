import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

/**
 * Sign-out row shown at the bottom of the More -> App card (v1.5.3; previously
 * a small icon in the More header). Tapping it opens a brief in-app
 * confirmation (works on web + native) before calling `signOut()` and routing
 * to `/sign-in`; errors surface inline. Hidden while signed out.
 */
export function MoreSignOutButton({ divider = true }: { divider?: boolean } = {}) {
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
        className={cn(
          "flex-row items-center px-4 py-3 active:bg-surface-secondary",
          divider && "border-t border-border",
        )}
      >
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-error-soft">
          <Ionicons name="log-out-outline" size={16} color={keepwellTokens.colors.error} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-medium text-sm text-error">Sign out</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            Sign out of this device
          </Text>
        </View>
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
              Sign out of Keepwell OS?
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
                  <ActivityIndicator size="small" color={keepwellTokens.colors.surface} />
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
