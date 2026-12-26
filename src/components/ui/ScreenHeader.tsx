import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";

export type ScreenHeaderProps = {
  title: string;
  /** Top-left back link label, e.g. "More", "Back", "Settings". */
  backLabel?: string;
  onBack?: () => void;
  /** Left-hand slot inside the title row (e.g. the More tab's sign-out icon). */
  left?: ReactNode;
  /** Right-hand slot (e.g. the Settings gear on Today and More). */
  right?: ReactNode;
  className?: string;
};

/**
 * Shared screen header for all Keepwell OS screens (native headers are hidden).
 * Handles the top safe-area inset and renders an optional `‹ Label` back link
 * above the title row so stack screens can implement their exact back rules.
 */
export function ScreenHeader({ title, backLabel, onBack, left, right, className }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const showBack = Boolean(backLabel && onBack);

  return (
    <View
      className={cn("bg-surface px-4 pb-3", className)}
      style={{ paddingTop: insets.top + 12 }}
    >
      {showBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Back to ${backLabel}`}
          className="mb-1 flex-row items-center self-start active:opacity-70"
        >
          <Ionicons name="chevron-back" size={18} color={colors.primary} />
          <Text className="font-inter-medium text-base text-primary">{backLabel}</Text>
        </Pressable>
      ) : null}
      <View className="flex-row items-center justify-between">
        {left ? <View className="mr-2">{left}</View> : null}
        <Text
          className="flex-1 font-inter-bold text-2xl text-text-primary"
          numberOfLines={1}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {right ? <View className="ml-3">{right}</View> : null}
      </View>
    </View>
  );
}
