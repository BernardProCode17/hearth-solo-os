import { Pressable, Text, View } from "react-native";

import { EnergyPill } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { EnergyFilter } from "@/lib/taskRules";
import type { EnergyLevel } from "@/types/contracts";

export type EnergyFilterBarProps = {
  value: EnergyFilter;
  onChange: (value: EnergyFilter) => void;
  className?: string;
};

const ENERGY_LEVELS: EnergyLevel[] = ["low", "medium", "high"];

/**
 * Low/Medium/High energy filter pills with an "All" reset. Single-select;
 * tapping the active pill also returns to All.
 */
export function EnergyFilterBar({ value, onChange, className }: EnergyFilterBarProps) {
  const allSelected = value === "all";

  return (
    <View className={cn("flex-row flex-wrap items-center gap-2", className)}>
      <Pressable
        onPress={() => onChange("all")}
        accessibilityRole="button"
        accessibilityLabel="All energy levels"
        accessibilityState={{ selected: allSelected }}
        hitSlop={4}
        className={cn(
          "rounded-full border px-2.5 py-1 active:opacity-80",
          allSelected ? "border-primary bg-primary-soft" : "border-border bg-surface",
        )}
      >
        <Text
          className={cn(
            "font-inter-semibold text-xs",
            allSelected ? "text-primary" : "text-text-secondary",
          )}
        >
          All
        </Text>
      </Pressable>

      {ENERGY_LEVELS.map((level) => (
        <EnergyPill
          key={level}
          level={level}
          selected={value === level}
          onPress={() => onChange(value === level ? "all" : level)}
        />
      ))}
    </View>
  );
}
