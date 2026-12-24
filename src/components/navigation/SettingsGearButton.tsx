import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useThemeColors } from "@/context/ThemeContext";

/** Top-right Settings gear shown on both the Today and More tab screens. */
export function SettingsGearButton() {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={() => router.push("/settings")}
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full active:bg-surface-secondary"
    >
      <Ionicons name="settings-outline" size={22} color={colors.textPrimary} />
    </Pressable>
  );
}
