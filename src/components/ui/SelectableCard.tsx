import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type SelectableCardProps = {
  label: string;
  description?: string;
  icon?: IoniconName;
  selected: boolean;
  onPress: () => void;
  className?: string;
};

/** Radio-style option card used by onboarding and future settings toggles. */
export function SelectableCard({
  label,
  description,
  icon,
  selected,
  onPress,
  className,
}: SelectableCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      className={cn(
        "flex-row items-center rounded-2xl border p-4 active:opacity-80",
        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
        className,
      )}
    >
      {icon ? (
        <View
          className={cn(
            "mr-3 h-10 w-10 items-center justify-center rounded-xl",
            selected ? "bg-primary" : "bg-surface-secondary",
          )}
        >
          <Ionicons
            name={icon}
            size={20}
            color={selected ? keepwellTokens.colors.surface : keepwellTokens.colors.textSecondary}
          />
        </View>
      ) : null}
      <View className="flex-1">
        <Text className="font-inter-semibold text-base text-text-primary">{label}</Text>
        {description ? (
          <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
            {description}
          </Text>
        ) : null}
      </View>
      <View
        className={cn(
          "ml-3 h-5 w-5 items-center justify-center rounded-full border",
          selected ? "border-primary bg-primary" : "border-border-strong bg-surface",
        )}
      >
        {selected ? (
          <Ionicons name="checkmark" size={13} color={keepwellTokens.colors.surface} />
        ) : null}
      </View>
    </Pressable>
  );
}
