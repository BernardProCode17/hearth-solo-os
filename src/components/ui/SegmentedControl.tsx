import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";

export type SegmentedControlOption<T extends string> = {
  value: T;
  label: string;
  count?: number;
};

export type SegmentedControlProps<T extends string> = {
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/** Flat segmented tab control (Plan segments, later Tasks/Calendar switcher). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <View className={cn("flex-row rounded-xl border border-border bg-surface p-1", className)}>
      {options.map((option) => {
        const selected = option.value === value;
        const label =
          option.count !== undefined ? `${option.label} (${option.count})` : option.label;

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            className={cn(
              "flex-1 items-center justify-center rounded-lg px-1.5 py-2 active:opacity-80",
              selected ? "bg-primary" : "bg-transparent",
            )}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className={cn(
                "font-inter-semibold text-[13px]",
                selected ? "text-white" : "text-text-secondary",
              )}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
