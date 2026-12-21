import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import type { SelectOption } from "@/lib/settingsRules";

export type OptionChipGroupProps<T extends string> = {
  label: string;
  options: SelectOption<T>[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** Wrap-friendly single-select chip group used by Settings sections. */
export function OptionChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: OptionChipGroupProps<T>) {
  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">{label}</Text>
      <View className="mt-2 flex-row flex-wrap gap-2.5">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected, disabled }}
              className={cn(
                "rounded-full border px-3.5 py-2 active:opacity-80",
                selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                disabled && "opacity-60",
              )}
            >
              <Text
                className={cn(
                  "font-inter-semibold text-sm",
                  selected ? "text-primary" : "text-text-secondary",
                )}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
