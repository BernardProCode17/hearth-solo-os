import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type EmptyStateProps = {
  icon?: IoniconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

/** Centered placeholder for screens without content yet (and real empty lists later). */
export function EmptyState({
  icon = "leaf",
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <View className={cn("items-center justify-center px-6 py-10", className)}>
      <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-surface-secondary">
        <Ionicons name={icon} size={24} color={keepwellTokens.colors.textSecondary} />
      </View>
      <Text className="text-center font-inter-semibold text-base text-text-primary">{title}</Text>
      {description ? (
        <Text className="mt-1 text-center font-inter-regular text-sm text-text-secondary">
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          className="mt-5 rounded-xl bg-primary px-5 py-3 active:opacity-80"
        >
          <Text className="font-inter-semibold text-sm text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
