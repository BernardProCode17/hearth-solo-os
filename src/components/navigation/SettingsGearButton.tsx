import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { hearthTokens } from "@/theme/tokens";

/** Top-right Settings gear shown on both the Today and More tab screens. */
export function SettingsGearButton() {
  return (
    <Pressable
      onPress={() => router.push("/settings")}
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full active:bg-surface-secondary"
    >
      <Ionicons name="settings-outline" size={22} color={hearthTokens.colors.textPrimary} />
    </Pressable>
  );
}
