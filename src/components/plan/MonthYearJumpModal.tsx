import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  PICKER_MONTH_OPTIONS,
  PICKER_YEAR_PAGE_SIZE,
  buildPickerYearPage,
  getPickerMonth,
  getPickerYear,
  getPickerYearPageStart,
  getPickerYearRange,
  getTodayIso,
  setPickerMonth,
  shiftPickerYearPage,
} from "@/lib/calendarPickerRules";
import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

export type MonthYearJumpModalProps = {
  visible: boolean;
  /** Current `YYYY-MM` month key (the month grid on screen). */
  monthKey: string;
  onClose: () => void;
  onSelectMonthKey: (nextMonthKey: string) => void;
};

/**
 * Month / year jump sheet for the Plan Calendar (v1.7.0): pick a year from a
 * paged 12-year grid, then a month chip — the calendar jumps straight there.
 */
export function MonthYearJumpModal({
  visible,
  monthKey,
  onClose,
  onSelectMonthKey,
}: MonthYearJumpModalProps) {
  const insets = useSafeAreaInsets();
  const todayYear = Number(getTodayIso().slice(0, 4));
  const currentYear = getPickerYear(monthKey, todayYear);
  const currentMonth = getPickerMonth(monthKey);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [pageStart, setPageStart] = useState(() =>
    getPickerYearPageStart(currentYear, getPickerYearRange(todayYear, currentYear)),
  );

  useEffect(() => {
    if (!visible) return;
    const year = getPickerYear(monthKey, todayYear);
    setSelectedYear(year);
    setPageStart(getPickerYearPageStart(year, getPickerYearRange(todayYear, year)));
  }, [visible, monthKey, todayYear]);

  const range = useMemo(
    () => getPickerYearRange(todayYear, selectedYear),
    [todayYear, selectedYear],
  );
  const years = useMemo(
    () => buildPickerYearPage(pageStart, range, PICKER_YEAR_PAGE_SIZE),
    [pageStart, range],
  );
  const firstYear = years[0] ?? selectedYear;
  const lastYear = years[years.length - 1] ?? selectedYear;

  const changePage = (delta: number) => {
    const nextStart = shiftPickerYearPage(pageStart, delta, range, PICKER_YEAR_PAGE_SIZE);
    setPageStart(nextStart);
    const page = buildPickerYearPage(nextStart, range, PICKER_YEAR_PAGE_SIZE);
    if (page.length > 0 && !page.includes(selectedYear)) {
      setSelectedYear(page[0] ?? selectedYear);
    }
  };

  const handleSelectMonth = (month: number) => {
    const nextMonthKey = setPickerMonth(monthKey, { year: selectedYear, month });
    onSelectMonthKey(nextMonthKey);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close month and year picker"
          className="absolute inset-0"
        />
        <View
          className="max-h-[90%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              Jump to month
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close month and year picker"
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
            <View className="flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-2 py-2">
              <Pressable
                onPress={() => changePage(-1)}
                accessibilityRole="button"
                accessibilityLabel="Earlier years"
                hitSlop={8}
                className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
              >
                <Ionicons name="chevron-back" size={18} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
              <Text className="font-inter-semibold text-sm text-text-primary">
                {firstYear} – {lastYear}
              </Text>
              <Pressable
                onPress={() => changePage(1)}
                accessibilityRole="button"
                accessibilityLabel="Later years"
                hitSlop={8}
                className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
              >
                <Ionicons name="chevron-forward" size={18} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
            </View>

            <View className="mt-3 flex-row flex-wrap">
              {years.map((year) => {
                const selected = year === selectedYear;
                const isCurrent = year === currentYear;
                return (
                  <View key={year} className="w-1/3 px-1 py-1">
                    <Pressable
                      onPress={() => setSelectedYear(year)}
                      accessibilityRole="button"
                      accessibilityLabel={`Year ${year}`}
                      accessibilityState={{ selected }}
                      className={cn(
                        "items-center justify-center rounded-xl border py-2 active:opacity-80",
                        selected ? "border-primary bg-primary" : "border-border bg-surface",
                      )}
                    >
                      <Text
                        className={cn(
                          "font-inter-semibold text-sm",
                          selected
                            ? "text-surface"
                            : isCurrent
                              ? "text-primary"
                              : "text-text-primary",
                        )}
                      >
                        {year}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <Text className="mt-4 font-inter-semibold text-sm text-text-secondary">
              Month · {selectedYear}
            </Text>
            <View className="mt-2 flex-row flex-wrap">
              {PICKER_MONTH_OPTIONS.map((option) => {
                const selected = option.value === currentMonth && selectedYear === currentYear;
                return (
                  <View key={option.value} className="w-1/3 px-1 py-1">
                    <Pressable
                      onPress={() => handleSelectMonth(option.value)}
                      accessibilityRole="button"
                      accessibilityLabel={`${option.label} ${selectedYear}`}
                      accessibilityState={{ selected }}
                      className={cn(
                        "items-center justify-center rounded-xl border py-2 active:opacity-80",
                        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                      )}
                    >
                      <Text
                        className={cn(
                          "font-inter-medium text-sm",
                          selected ? "text-primary" : "text-text-primary",
                        )}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
