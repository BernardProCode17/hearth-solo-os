import { Pressable, Text, View } from "react-native";

import type { EnergyLevel } from "@/types/contracts";
import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

export type EnergyPillProps = {
  level: EnergyLevel;
  selected?: boolean;
  onPress?: () => void;
  className?: string;
};

const levelLabel: Record<EnergyLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const levelContainerClassName: Record<EnergyLevel, string> = {
  low: "bg-success-soft",
  medium: "bg-warning-soft",
  high: "bg-error-soft",
};

const levelTextClassName: Record<EnergyLevel, string> = {
  low: "text-success",
  medium: "text-warning",
  high: "text-error",
};

const levelDotColor: Record<EnergyLevel, string> = {
  low: keepwellTokens.colors.success,
  medium: keepwellTokens.colors.warning,
  high: keepwellTokens.colors.error,
};

/**
 * Energy level chip (low / medium / high). Pass `onPress` to use it as a
 * filter option on Today and Plan; omit it for a read-only label.
 */
export function EnergyPill({ level, selected = false, onPress, className }: EnergyPillProps) {
  const content = (
    <>
      <View
        className="mr-1.5 h-2 w-2 rounded-full"
        style={{ backgroundColor: levelDotColor[level] }}
      />
      <Text className={cn("font-inter-semibold text-xs", levelTextClassName[level])}>
        {levelLabel[level]}
      </Text>
    </>
  );

  const classes = cn(
    "flex-row items-center self-start rounded-full border px-2.5 py-1",
    levelContainerClassName[level],
    selected ? "border-primary" : "border-transparent",
    className
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${levelLabel[level]} energy`}
        accessibilityState={{ selected }}
        hitSlop={4}
        className={cn(classes, "active:opacity-80")}
      >
        {content}
      </Pressable>
    );
  }

  return <View className={classes}>{content}</View>;
}
