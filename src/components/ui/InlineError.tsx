import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

export type InlineErrorProps = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
};

/** Flat error-toned banner with optional retry action and dismiss control. */
export function InlineError({
  message,
  actionLabel,
  onAction,
  onDismiss,
  className,
}: InlineErrorProps) {
  return (
    <View
      className={cn(
        "flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5",
        className,
      )}
    >
      <Ionicons name="alert-circle-outline" size={18} color={keepwellTokens.colors.error} />
      <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          className="ml-2 active:opacity-70"
        >
          <Text className="font-inter-semibold text-sm text-error underline">{actionLabel}</Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss error"
          className="ml-2 active:opacity-70"
        >
          <Ionicons name="close" size={16} color={keepwellTokens.colors.error} />
        </Pressable>
      ) : null}
    </View>
  );
}
