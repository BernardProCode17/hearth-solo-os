import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

export type ListRowProps = {
  title: string;
  subtitle?: string | null;
  /** Optional leading element (StatusDot, icon tile, checkbox…). */
  leading?: ReactNode;
  /** Optional right-side content rendered before the chevron. */
  right?: ReactNode;
  onPress?: () => void;
  /** Draw the hairline top divider (set false for the first row in a GroupedCard). */
  divider?: boolean;
  showChevron?: boolean;
  accessibilityLabel?: string;
  className?: string;
};

/**
 * Single grouped-list row (v1.5 UI): compact row inside a `GroupedCard` with a
 * hairline top divider, optional leading element, title/subtitle, right slot,
 * and chevron. Tappable when `onPress` is provided.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  right,
  onPress,
  divider = true,
  showChevron = false,
  accessibilityLabel,
  className,
}: ListRowProps) {
  const content = (
    <>
      {leading ? <View className="mr-3">{leading}</View> : null}
      <View className="flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View className="ml-2">{right}</View> : null}
      {showChevron ? (
        <View className="ml-2">
          <Ionicons name="chevron-forward" size={16} color={keepwellTokens.colors.textSecondary} />
        </View>
      ) : null}
    </>
  );

  const rowClassName = cn(
    "flex-row items-center px-4 py-3",
    divider && "border-t border-border",
    className,
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        className={cn(rowClassName, "active:bg-surface-secondary")}
      >
        {content}
      </Pressable>
    );
  }

  return <View className={rowClassName}>{content}</View>;
}
