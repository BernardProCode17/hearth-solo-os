import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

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
  /**
   * v1.8.0: "sheet" (default) opens the option list in a bottom-sheet Modal.
   * "inline" expands the list right under the field instead — used inside
   * modals (Work → Log / Edit shift) so no nested Modal is needed.
   */
  presentation?: "sheet" | "inline";
};

/**
 * Compact select field: a pressable input-like box that opens the option list
 * (bottom-sheet Modal by default, or an inline panel with
 * `presentation="inline"`). Checkmark on the selected option; no native picker
 * dependency — matches Keepwell OS's sheet + form-control styling.
 */
export function DropdownField({
  label,
  value,
  options,
  onChange,
  placeholder = "Select…",
  disabled = false,
  presentation = "sheet",
}: DropdownFieldProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const selected = options.find((option) => option.value === value) ?? null;

  const handleSelect = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  const renderOption = (option: DropdownOption) => {
    const isSelected = option.value === value;
    return (
      <Pressable
        key={option.value}
        onPress={() => handleSelect(option.value)}
        accessibilityRole="button"
        accessibilityLabel={option.label}
        accessibilityState={{ selected: isSelected }}
        className={cn(
          "flex-row items-center justify-between border-b border-border px-3 py-3 active:opacity-70",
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
          <Ionicons name="checkmark" size={18} color={keepwellTokens.colors.primary} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">{label}</Text>
      <Pressable
        onPress={() => {
          if (!disabled) setOpen((current) => !current);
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
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={keepwellTokens.colors.textSecondary}
        />
      </Pressable>

      {presentation === "inline" ? (
        open ? (
          <View className="mt-1.5 overflow-hidden rounded-xl border border-border bg-surface">
            {options.map(renderOption)}
          </View>
        ) : null
      ) : (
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
                  <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
                </Pressable>
              </View>
              <ScrollView
                className="px-4"
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ paddingBottom: 8 }}
                showsVerticalScrollIndicator={false}
              >
                {options.map(renderOption)}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
