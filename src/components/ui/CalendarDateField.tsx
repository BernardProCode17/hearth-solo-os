import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import {
  CALENDAR_WEEKDAY_HEADERS,
  PICKER_MONTH_OPTIONS,
  PICKER_YEAR_PAGE_SIZE,
  buildCalendarMonthCells,
  buildPickerYearPage,
  chunkCalendarWeeks,
  formatIsoDateDisplay,
  getMonthKeyForDate,
  getPickerMonth,
  getPickerYear,
  getPickerYearPageStart,
  getPickerYearRange,
  getTodayIso,
  setPickerMonth,
  shiftPickerMonth,
  shiftPickerYearPage,
} from "@/lib/calendarPickerRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";

export type CalendarDateFieldProps = {
  label: string;
  /** ISO date (`YYYY-MM-DD`) or "" when unset. */
  value: string;
  /** Called with the picked ISO date, or "" when cleared. */
  onChange: (iso: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  helperText?: string;
  /** Show the "Clear date" action (default true). */
  allowClear?: boolean;
  /** Optional earliest selectable date (ISO); earlier days are disabled. */
  minimumIso?: string;
};

/**
 * Calendar date picker field (v1.2.1): a pressable input-like box that opens a
 * lightweight bottom-sheet calendar modal (month navigation + 6×7 day grid).
 * Pure React Native — no native date-picker dependency — and it never asks the
 * user to type a raw YYYY-MM-DD string.
 */
export function CalendarDateField({
  label,
  value,
  onChange,
  placeholder = "Pick a date",
  required = false,
  disabled = false,
  helperText,
  allowClear = true,
  minimumIso,
}: CalendarDateFieldProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const todayIso = getTodayIso();
  const todayYear = Number(todayIso.slice(0, 4));
  const todayMonth = Number(todayIso.slice(5, 7));
  const display = formatIsoDateDisplay(value);
  const [monthKey, setMonthKey] = useState(() => getMonthKeyForDate(value) || todayIso.slice(0, 7));
  /** Inline Month / Year jump panel (v1.5 UI 2) — null shows the day grid. */
  const [panel, setPanel] = useState<"month" | "year" | null>(null);
  const [yearPageStart, setYearPageStart] = useState(() =>
    getPickerYearPageStart(todayYear, getPickerYearRange(todayYear, todayYear)),
  );

  const pickerYear = getPickerYear(monthKey, todayYear);
  const pickerMonth = getPickerMonth(monthKey);
  const yearRange = getPickerYearRange(todayYear, pickerYear);
  const monthShortLabel = PICKER_MONTH_OPTIONS[pickerMonth - 1]?.label ?? "";
  const yearPage = buildPickerYearPage(yearPageStart, yearRange);
  const yearPageDescending = [...yearPage].reverse();
  const canPrevYearPage = yearPageStart > yearRange.min;
  const canNextYearPage = yearPageStart + PICKER_YEAR_PAGE_SIZE - 1 < yearRange.max;

  const openPicker = () => {
    if (disabled) return;
    const nextKey = getMonthKeyForDate(value) || todayIso.slice(0, 7);
    setMonthKey(nextKey);
    setPanel(null);
    setYearPageStart(
      getPickerYearPageStart(
        getPickerYear(nextKey, todayYear),
        getPickerYearRange(todayYear, getPickerYear(nextKey, todayYear)),
      ),
    );
    setOpen(true);
  };

  const handleSelect = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const shiftMonth = (delta: number) => {
    setPanel(null);
    setMonthKey((current) => shiftPickerMonth(current, delta));
  };

  const togglePanel = (next: "month" | "year") => {
    if (panel === next) {
      setPanel(null);
      return;
    }
    if (next === "year") {
      setYearPageStart(getPickerYearPageStart(pickerYear, yearRange));
    }
    setPanel(next);
  };

  const handlePickMonth = (month: number) => {
    setMonthKey((current) => setPickerMonth(current, { month }));
    setPanel(null);
  };

  const handlePickYear = (year: number) => {
    setMonthKey((current) => setPickerMonth(current, { year }));
    setPanel(null);
  };

  const weeks = chunkCalendarWeeks(buildCalendarMonthCells(monthKey));

  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">
        {label}
        {required ? <Text className="text-error"> *</Text> : null}
      </Text>
      <Pressable
        onPress={openPicker}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display || placeholder}`}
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
            display ? "text-text-primary" : "text-text-secondary",
          )}
        >
          {display || placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={hearthTokens.colors.textSecondary} />
      </Pressable>
      {helperText ? (
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">{helperText}</Text>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={`Close ${label} calendar`}
            className="absolute inset-0"
          />
          <View
            className="overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center px-4 pb-1 pt-3">
              <Text className="flex-1 font-inter-bold text-lg text-text-primary">{label}</Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={`Close ${label} calendar`}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
              >
                <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
              </Pressable>
            </View>

            <View className="mt-1 flex-row items-center justify-between px-4">
              <Pressable
                onPress={() => shiftMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                hitSlop={6}
                className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
              >
                <Ionicons
                  name="chevron-back"
                  size={18}
                  color={hearthTokens.colors.textPrimary}
                />
              </Pressable>

              <View className="flex-1 flex-row items-center justify-center gap-2 px-2">
                <Pressable
                  onPress={() => togglePanel("month")}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose month, currently ${monthShortLabel}`}
                  accessibilityState={{ expanded: panel === "month" }}
                  hitSlop={4}
                  className={cn(
                    "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                    panel === "month"
                      ? "border-primary bg-primary-soft"
                      : "border-border bg-surface",
                  )}
                >
                  <Text
                    className={cn(
                      "font-inter-semibold text-sm",
                      panel === "month" ? "text-primary" : "text-text-primary",
                    )}
                  >
                    {monthShortLabel}
                  </Text>
                  <View className="ml-1">
                    <Ionicons
                      name={panel === "month" ? "chevron-up" : "chevron-down"}
                      size={13}
                      color={
                        panel === "month"
                          ? hearthTokens.colors.primary
                          : hearthTokens.colors.textSecondary
                      }
                    />
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => togglePanel("year")}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose year, currently ${pickerYear}`}
                  accessibilityState={{ expanded: panel === "year" }}
                  hitSlop={4}
                  className={cn(
                    "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                    panel === "year"
                      ? "border-primary bg-primary-soft"
                      : "border-border bg-surface",
                  )}
                >
                  <Text
                    style={tabularNums}
                    className={cn(
                      "font-inter-semibold text-sm",
                      panel === "year" ? "text-primary" : "text-text-primary",
                    )}
                  >
                    {pickerYear}
                  </Text>
                  <View className="ml-1">
                    <Ionicons
                      name={panel === "year" ? "chevron-up" : "chevron-down"}
                      size={13}
                      color={
                        panel === "year"
                          ? hearthTokens.colors.primary
                          : hearthTokens.colors.textSecondary
                      }
                    />
                  </View>
                </Pressable>
              </View>

              <Pressable
                onPress={() => shiftMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={6}
                className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
              >
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={hearthTokens.colors.textPrimary}
                />
              </Pressable>
            </View>

            {panel === "month" ? (
              <View className="mt-3 px-4 pb-1">
                <View className="flex-row flex-wrap justify-between">
                  {PICKER_MONTH_OPTIONS.map((option) => {
                    const selected = option.value === pickerMonth;
                    const isThisMonth = option.value === todayMonth && pickerYear === todayYear;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => handlePickMonth(option.value)}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${option.label} ${pickerYear}`}
                        accessibilityState={{ selected }}
                        className={cn(
                          "mb-2 w-[23.5%] items-center justify-center rounded-xl border py-2.5 active:opacity-80",
                          selected
                            ? "border-primary bg-primary"
                            : isThisMonth
                              ? "border-primary bg-surface"
                              : "border-border bg-surface",
                        )}
                      >
                        <Text
                          className={cn(
                            "font-inter-semibold text-sm",
                            selected ? "text-white" : "text-text-primary",
                          )}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : panel === "year" ? (
              <View className="mt-3 px-4 pb-1">
                <View className="flex-row items-center justify-between">
                  <Pressable
                    onPress={() =>
                      setYearPageStart((current) => shiftPickerYearPage(current, -1, yearRange))
                    }
                    disabled={!canPrevYearPage}
                    accessibilityRole="button"
                    accessibilityLabel="Earlier years"
                    hitSlop={6}
                    className={cn(
                      "h-8 w-8 items-center justify-center rounded-full border border-border bg-surface active:opacity-80",
                      !canPrevYearPage && "opacity-40",
                    )}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={16}
                      color={hearthTokens.colors.textPrimary}
                    />
                  </Pressable>
                  <Text
                    style={tabularNums}
                    className="font-inter-medium text-xs text-text-secondary"
                  >
                    {yearPage[0]} – {yearPage[yearPage.length - 1]}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setYearPageStart((current) => shiftPickerYearPage(current, 1, yearRange))
                    }
                    disabled={!canNextYearPage}
                    accessibilityRole="button"
                    accessibilityLabel="Later years"
                    hitSlop={6}
                    className={cn(
                      "h-8 w-8 items-center justify-center rounded-full border border-border bg-surface active:opacity-80",
                      !canNextYearPage && "opacity-40",
                    )}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={hearthTokens.colors.textPrimary}
                    />
                  </Pressable>
                </View>

                <View className="mt-2 flex-row flex-wrap justify-between">
                  {yearPageDescending.map((year) => {
                    const selected = year === pickerYear;
                    const isThisYear = year === todayYear;
                    return (
                      <Pressable
                        key={year}
                        onPress={() => handlePickYear(year)}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${year}`}
                        accessibilityState={{ selected }}
                        className={cn(
                          "mb-2 w-[23.5%] items-center justify-center rounded-xl border py-2.5 active:opacity-80",
                          selected
                            ? "border-primary bg-primary"
                            : isThisYear
                              ? "border-primary bg-surface"
                              : "border-border bg-surface",
                        )}
                      >
                        <Text
                          style={tabularNums}
                          className={cn(
                            "font-inter-semibold text-sm",
                            selected ? "text-white" : "text-text-primary",
                          )}
                        >
                          {year}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : (
              <>
            <View className="mt-2 flex-row px-3">
              {CALENDAR_WEEKDAY_HEADERS.map((header, index) => (
                <View key={`${header}-${index}`} className="flex-1 items-center py-1">
                  <Text className="font-inter-medium text-xs text-text-secondary">{header}</Text>
                </View>
              ))}
            </View>

            {weeks.map((week, weekIndex) => (
              <View key={weekIndex} className="flex-row px-3">
                {week.map((cell) => {
                  const selected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  const unavailable = minimumIso ? cell.iso < minimumIso : false;
                  return (
                    <View key={cell.iso} className="flex-1 items-center py-1">
                      <Pressable
                        onPress={() => {
                          if (!unavailable) handleSelect(cell.iso);
                        }}
                        disabled={unavailable}
                        accessibilityRole="button"
                        accessibilityLabel={cell.iso}
                        accessibilityState={{ selected, disabled: unavailable }}
                        className={cn(
                          "h-10 w-10 items-center justify-center rounded-full active:opacity-70",
                          selected
                            ? "bg-primary"
                            : isToday
                              ? "border border-primary bg-surface"
                              : "",
                          unavailable && "opacity-30",
                        )}
                      >
                        <Text
                          className={cn(
                            "font-inter-medium text-sm",
                            selected
                              ? "text-white"
                              : cell.inMonth
                                ? "text-text-primary"
                                : "text-text-secondary",
                          )}
                        >
                          {cell.day}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ))}
              </>
            )}

            <View className="mt-3 flex-row items-center gap-2 px-4">
              <Pressable
                onPress={() => handleSelect(todayIso)}
                accessibilityRole="button"
                accessibilityLabel={`Choose today, ${todayIso}`}
                className="flex-1 items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-primary">Today</Text>
              </Pressable>
              {allowClear && value ? (
                <Pressable
                  onPress={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${label}`}
                  className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-2.5 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-sm text-text-primary">Clear date</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

