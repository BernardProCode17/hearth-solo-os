import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import {
  PURCHASE_CATEGORY_FILTER_OPTIONS,
  type PurchaseCategoryFilter,
} from "@/lib/purchaseRules";
import { keepwellTokens } from "@/theme/tokens";

export type PurchaseFilterSheetProps = {
  visible: boolean;
  categoryFilter: PurchaseCategoryFilter;
  onCategoryChange: (value: PurchaseCategoryFilter) => void;
  /** Effective list filter value ("all" | "none" | list id). */
  listFilter: string;
  listFilterOptions: { value: string; label: string }[];
  onListChange: (value: string) => void;
  /** True when a category or list filter is active. */
  hasActiveFilters: boolean;
  onReset: () => void;
  onClose: () => void;
};

/**
 * Purchases filter bottom sheet (v1.5 UI 2): holds the Category and List chip
 * groups so the Purchases screen only shows one compact Filter button.
 * Changes apply live; Done simply closes the sheet.
 */
export function PurchaseFilterSheet({
  visible,
  categoryFilter,
  onCategoryChange,
  listFilter,
  listFilterOptions,
  onListChange,
  hasActiveFilters,
  onReset,
  onClose,
}: PurchaseFilterSheetProps) {
  const insets = useSafeAreaInsets();
  const showListFilter = listFilterOptions.length > 2;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close purchase filters"
          className="absolute inset-0"
        />
        <View
          className="max-h-[85%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              Filter purchases
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close purchase filters"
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
            <OptionChipGroup
              label="Category"
              options={PURCHASE_CATEGORY_FILTER_OPTIONS}
              value={categoryFilter}
              onChange={onCategoryChange}
            />
            {showListFilter ? (
              <OptionChipGroup
                label="List"
                options={listFilterOptions}
                value={listFilter}
                onChange={onListChange}
              />
            ) : null}
          </ScrollView>

          <View className="mt-2 flex-row gap-2 px-4">
            {hasActiveFilters ? (
              <Pressable
                onPress={onReset}
                accessibilityRole="button"
                accessibilityLabel="Reset purchase filters"
                className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-primary">Reset</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Done filtering"
              className="flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-white">Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
