import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField } from "@/components/ui";
import {
  EXPENSE_RANGE_OPTIONS,
  EXPENSE_STATUS_FILTER_OPTIONS,
  getExpenseCategoryFilterOptions,
  type ExpenseFilterState,
} from "@/lib/expenseRules";
import { keepwellTokens } from "@/theme/tokens";

export type ExpenseFilterSheetProps = {
  visible: boolean;
  filter: ExpenseFilterState;
  onChange: (next: ExpenseFilterState) => void;
  /** Categories already used by the user's expenses (drives the chips). */
  categoriesInUse: string[];
  /** True when a status, category, or date range filter is active. */
  hasActiveFilters: boolean;
  onReset: () => void;
  onClose: () => void;
};

/**
 * Expense history filter sheet (v1.9.0, Batch 3): status (All / Planned /
 * Purchased), category (All / Uncategorised / categories in use) and date
 * range (Today, 7 days, 30 days, This month, This year, Custom from/to).
 * Changes apply live; Done simply closes the sheet.
 */
export function ExpenseFilterSheet({
  visible,
  filter,
  onChange,
  categoriesInUse,
  hasActiveFilters,
  onReset,
  onClose,
}: ExpenseFilterSheetProps) {
  const insets = useSafeAreaInsets();
  const patch = (next: Partial<ExpenseFilterState>) => onChange({ ...filter, ...next });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close expense filters"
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
              Filter expenses
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close expense filters"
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
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <OptionChipGroup
              label="Status"
              options={EXPENSE_STATUS_FILTER_OPTIONS}
              value={filter.status}
              onChange={(value) => patch({ status: value })}
            />
            <OptionChipGroup
              label="Category"
              options={getExpenseCategoryFilterOptions(categoriesInUse)}
              value={filter.category}
              onChange={(value) => patch({ category: value })}
            />
            <OptionChipGroup
              label="Date range"
              options={EXPENSE_RANGE_OPTIONS}
              value={filter.range}
              onChange={(value) => patch({ range: value })}
            />
            {filter.range === "custom" ? (
              <>
                <CalendarDateField
                  label="From (optional)"
                  value={filter.from}
                  onChange={(value) => patch({ from: value })}
                  placeholder="Any date"
                />
                <CalendarDateField
                  label="To (optional)"
                  value={filter.to}
                  onChange={(value) => patch({ to: value })}
                  placeholder="Any date"
                />
              </>
            ) : null}
          </ScrollView>

          <View className="mt-2 flex-row gap-2 px-4">
            {hasActiveFilters ? (
              <Pressable
                onPress={onReset}
                accessibilityRole="button"
                accessibilityLabel="Reset expense filters"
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
