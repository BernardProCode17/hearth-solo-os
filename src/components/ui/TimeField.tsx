import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import {
  buildHourOptions,
  buildMinuteOptions,
  buildPeriodOptions,
  dateToTimeValue,
  formatTimeValueDisplay,
  joinTimeValue,
  splitTimeValue,
  timeValueToDate,
  type TimeMinuteStep,
  type TimeValueParts,
} from "@/lib/timeRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

export type TimeFieldProps = {
  label: string;
  /** HH:MM (24-hour) or "" when unset. */
  value: string;
  /** Called with the picked HH:MM value, or "" when cleared. */
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  helperText?: string;
  /** Show a "Clear time" action (default false). */
  allowClear?: boolean;
  /** Minute granularity for the picker (default 5). */
  minuteStep?: TimeMinuteStep;
  /** Hours only (e.g. the daily digest reminder) - minutes are saved as 00. */
  hourOnly?: boolean;
  accessibilityLabel?: string;
};

const FALLBACK_PARTS: TimeValueParts = { hour12: 9, minute: 0, period: "AM" };

/**
 * Time picker field (v1.5.1): replaces every manual HH:MM text input.
 * - iOS: bottom sheet with the native spinner (mode="time").
 * - Android: native time dialog via DateTimePickerAndroid.open.
 * - Web + hour-only fields: a clean in-app time sheet (AM/PM + hour/minute
 *   chips) so it works everywhere the native picker is unavailable.
 */
export function TimeField({
  label,
  value,
  onChange,
  placeholder = "Pick a time",
  required = false,
  disabled = false,
  helperText,
  allowClear = false,
  minuteStep = 5,
  hourOnly = false,
  accessibilityLabel,
}: TimeFieldProps) {
  const insets = useSafeAreaInsets();
  const [iosOpen, setIosOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [pendingDate, setPendingDate] = useState<Date>(() => new Date());
  const [parts, setParts] = useState<TimeValueParts>(FALLBACK_PARTS);

  const display = formatTimeValueDisplay(value);

  const openPicker = () => {
    if (disabled) return;
    const baseDate = timeValueToDate(value);

    if (!hourOnly && Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: baseDate,
        mode: "time",
        is24Hour: false,
        minuteInterval: minuteStep,
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(dateToTimeValue(date));
        },
      });
      return;
    }

    if (!hourOnly && Platform.OS === "ios") {
      setPendingDate(baseDate);
      setIosOpen(true);
      return;
    }

    setParts(splitTimeValue(value) ?? FALLBACK_PARTS);
    setGridOpen(true);
  };

  const closeIos = () => setIosOpen(false);

  const handleIosDone = () => {
    onChange(dateToTimeValue(pendingDate));
    setIosOpen(false);
  };

  const handleIosClear = () => {
    onChange("");
    setIosOpen(false);
  };

  const closeGrid = () => setGridOpen(false);

  const handleGridDone = () => {
    onChange(
      joinTimeValue({
        hour12: parts.hour12,
        minute: hourOnly ? 0 : parts.minute,
        period: parts.period,
      }),
    );
    setGridOpen(false);
  };

  const handleGridClear = () => {
    onChange("");
    setGridOpen(false);
  };

  const hourOptions = buildHourOptions();
  const minuteOptions = buildMinuteOptions(minuteStep, parts.minute);
  const periodOptions = buildPeriodOptions();
  const gridPreview = formatTimeValueDisplay(
    joinTimeValue({ hour12: parts.hour12, minute: hourOnly ? 0 : parts.minute, period: parts.period }),
  );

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
        accessibilityLabel={`${accessibilityLabel ?? label}: ${display || placeholder}`}
        accessibilityHint="Opens a time picker"
        accessibilityState={{ disabled, expanded: iosOpen || gridOpen }}
        className={cn(
          "mt-1.5 flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-3 py-2.5 active:opacity-80",
          disabled && "opacity-60",
        )}
      >
        <Text
          style={tabularNums}
          numberOfLines={1}
          className={cn(
            "flex-1 pr-2 font-inter-regular text-base",
            display ? "text-text-primary" : "text-text-secondary",
          )}
        >
          {display || placeholder}
        </Text>
        <Ionicons name="time-outline" size={18} color={keepwellTokens.colors.textSecondary} />
      </Pressable>
      {helperText ? (
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">{helperText}</Text>
      ) : null}

      <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={closeIos}>
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
          <Pressable
            onPress={closeIos}
            accessibilityRole="button"
            accessibilityLabel={`Close ${label} time picker`}
            className="absolute inset-0"
          />
          <View
            className="overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center justify-between px-4 pb-1 pt-3">
              <Pressable
                onPress={closeIos}
                accessibilityRole="button"
                accessibilityLabel="Cancel time"
                hitSlop={8}
                className="py-1 pr-2 active:opacity-70"
              >
                <Text className="font-inter-medium text-sm text-text-secondary">Cancel</Text>
              </Pressable>
              <Text className="font-inter-bold text-lg text-text-primary">{label}</Text>
              <Pressable
                onPress={handleIosDone}
                accessibilityRole="button"
                accessibilityLabel="Done"
                hitSlop={8}
                className="py-1 pl-2 active:opacity-70"
              >
                <Text className="font-inter-semibold text-sm text-primary">Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={pendingDate}
              mode="time"
              display="spinner"
              minuteInterval={minuteStep}
              themeVariant="light"
              textColor={keepwellTokens.colors.textPrimary}
              accentColor={keepwellTokens.colors.primary}
              onValueChange={(_event, date) => {
                if (date) setPendingDate(date);
              }}
              style={{ alignSelf: "stretch", height: 216 }}
            />
            {allowClear ? (
              <Pressable
                onPress={handleIosClear}
                accessibilityRole="button"
                accessibilityLabel="Clear time"
                className="mt-1 items-center self-center rounded-xl border border-border bg-surface px-4 py-2 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-secondary">Clear time</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
      <Modal visible={gridOpen} transparent animationType="fade" onRequestClose={closeGrid}>
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
          <Pressable
            onPress={closeGrid}
            accessibilityRole="button"
            accessibilityLabel={`Close ${label} time picker`}
            className="absolute inset-0"
          />
          <View
            className="overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center justify-between px-4 pb-1 pt-3">
              <Pressable
                onPress={closeGrid}
                accessibilityRole="button"
                accessibilityLabel="Cancel time"
                hitSlop={8}
                className="py-1 pr-2 active:opacity-70"
              >
                <Text className="font-inter-medium text-sm text-text-secondary">Cancel</Text>
              </Pressable>
              <Text className="font-inter-bold text-lg text-text-primary">{label}</Text>
              <Pressable
                onPress={handleGridDone}
                accessibilityRole="button"
                accessibilityLabel="Done"
                hitSlop={8}
                className="py-1 pl-2 active:opacity-70"
              >
                <Text className="font-inter-semibold text-sm text-primary">Done</Text>
              </Pressable>
            </View>
            <Text
              style={tabularNums}
              className="mt-1 text-center font-inter-semibold text-2xl text-text-primary"
            >
              {gridPreview}
            </Text>
            <ScrollView
              className="mt-3 px-4"
              style={{ maxHeight: 320 }}
              showsVerticalScrollIndicator={false}
            >
              <View className="flex-row justify-center gap-2">
                {periodOptions.map((period) => {
                  const selected = parts.period === period;
                  return (
                    <Pressable
                      key={period}
                      onPress={() => setParts((current) => ({ ...current, period }))}
                      accessibilityRole="button"
                      accessibilityLabel={period === "AM" ? "AM" : "PM"}
                      accessibilityState={{ selected }}
                      className={cn(
                        "rounded-full border px-5 py-1.5 active:opacity-80",
                        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                      )}
                    >
                      <Text
                        className={cn(
                          "font-inter-semibold text-sm",
                          selected ? "text-primary" : "text-text-secondary",
                        )}
                      >
                        {period}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text
                className="mt-4 font-inter-medium text-xs uppercase text-text-secondary"
                style={{ letterSpacing: 0.8 }}
              >
                Hour
              </Text>
              <View className="mt-2 flex-row flex-wrap justify-between">
                {hourOptions.map((hour) => (
                  <TimeSheetChip
                    key={`hour-${hour}`}
                    label={String(hour)}
                    accessibilityLabel={`Hour ${hour}`}
                    selected={parts.hour12 === hour}
                    onPress={() => setParts((current) => ({ ...current, hour12: hour }))}
                  />
                ))}
              </View>
              {!hourOnly ? (
                <>
                  <Text
                    className="mt-2 font-inter-medium text-xs uppercase text-text-secondary"
                    style={{ letterSpacing: 0.8 }}
                  >
                    Minute
                  </Text>
                  <View className="mt-2 flex-row flex-wrap justify-between">
                    {minuteOptions.map((minute) => (
                      <TimeSheetChip
                        key={`minute-${minute}`}
                        label={String(minute).padStart(2, "0")}
                        accessibilityLabel={`Minute ${minute}`}
                        selected={parts.minute === minute}
                        onPress={() => setParts((current) => ({ ...current, minute }))}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </ScrollView>
            {allowClear ? (
              <Pressable
                onPress={handleGridClear}
                accessibilityRole="button"
                accessibilityLabel="Clear time"
                className="mt-2 items-center self-center rounded-xl border border-border bg-surface px-4 py-2 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-secondary">Clear time</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

type TimeSheetChipProps = {
  label: string;
  accessibilityLabel: string;
  selected: boolean;
  onPress: () => void;
};

function TimeSheetChip({ label, accessibilityLabel, selected, onPress }: TimeSheetChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={{ width: "15%" }}
      className={cn(
        "mb-2 items-center justify-center rounded-xl border py-2 active:opacity-80",
        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
      )}
    >
      <Text
        style={tabularNums}
        className={cn(
          "font-inter-semibold text-sm",
          selected ? "text-primary" : "text-text-primary",
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}