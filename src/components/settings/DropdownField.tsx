import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

export type DropdownOption = {
  value: string;
  label: string;
};

export type DropdownFieldProps = {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

/**
 * Compact select field: a pressable input-like box that opens a bottom-sheet
 * Modal list of options (checkmark on the selected one). No native picker
 * dependency — matches Hearth's existing sheet + form-control styling.
 */
export function DropdownField({
  label,
  value,
  options,
  onChange,
  placeholder = "Select…",
  disabled = false,
}: DropdownFieldProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const selected = options.find((option) => option.value === value) ?? null;

  const handleSelect = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">{label}</Text>
      <Pressable
        onPress={() => {
          if (!disabled) setOpen(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        accessibilityState={{ disabled, expanded: open }}
        className={cn(
          "mt-1.5 flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-3 py-2.5 active:opacity-80",
          disabled && "opacity-60",
        )}
      >
        <Text
          numberOfLines={1}
          className={cn(
            "flex-1 pr-2 font-inter-regular text-base",
            selected ? "text-text-primary" : "text-text-secondary",
          )}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={hearthTokens.colors.textSecondary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={`Close ${label} list`}
            className="absolute inset-0"
          />
          <View
            className="max-h-[80%] overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center px-4 pb-2 pt-3">
              <Text className="flex-1 font-inter-bold text-xl text-text-primary">{label}</Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={`Close ${label} list`}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
              >
                <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
              </Pressable>
            </View>
            <ScrollView
              className="px-4"
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
            >
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => handleSelect(option.value)}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: isSelected }}
                    className={cn(
                      "flex-row items-center justify-between border-b border-border py-3 active:opacity-70",
                      isSelected && "bg-primary-soft",
                    )}
                  >
                    <Text
                      className={cn(
                        "flex-1 font-inter-medium text-base",
                        isSelected ? "text-primary" : "text-text-primary",
                      )}
                    >
                      {option.label}
                    </Text>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={18} color={hearthTokens.colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
