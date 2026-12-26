import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { InlineError, TimeField } from "@/components/ui";
import {
  buildCalendarMonthCells,
  chunkCalendarWeeks,
  getMonthKeyForDate,
  getPickerMonthLabel,
  getTodayIso,
  shiftPickerMonth,
  type CalendarDayCell as PickerDayCell,
} from "@/lib/calendarPickerRules";
import { cn } from "@/lib/cn";
import { parseTimeInput } from "@/lib/quickCreateRules";
import { formatShortDate } from "@/lib/taskRules";
import { getScheduleTimeHint } from "@/lib/workRules";
import { keepwellTokens } from "@/theme/tokens";
import type { IsoTime, JobScheduleEntry } from "@/types/contracts";

export type SchedulePickerModalProps = {
  visible: boolean;
  /** ISO date inside the month shown first (e.g. today or the soonest entry). */
  initialDateIso: string;
  /** Current entries (kept as-is; new picks are appended). */
  entries: JobScheduleEntry[];
  onClose: () => void;
  onApply: (entries: JobScheduleEntry[]) => void;
};

const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * Multi-date Work schedule picker (v1.7.0): tap any number of dates on a month
 * grid, then optionally set one shared start / end time and note for the newly
 * picked dates. Dates already on the schedule stay greyed out; existing entries
 * are removed from the job form (never here).
 */
export function SchedulePickerModal({
  visible,
  initialDateIso,
  entries,
  onClose,
  onApply,
}: SchedulePickerModalProps) {
  const insets = useSafeAreaInsets();
  const todayIso = getTodayIso();
  const fallbackMonthKey = (getMonthKeyForDate(initialDateIso) || todayIso.slice(0, 7)) as string;
  const [monthKey, setMonthKey] = useState(fallbackMonthKey);
  const [picked, setPicked] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMonthKey(fallbackMonthKey);
    setPicked([]);
    setStartTime("");
    setEndTime("");
    setNote("");
    setError(null);
  }, [visible, fallbackMonthKey]);

  const existingDates = useMemo(() => new Set(entries.map((entry) => entry.date)), [entries]);
  const weeks = useMemo(() => chunkCalendarWeeks(buildCalendarMonthCells(monthKey)), [monthKey]);

  const toggleDate = (cell: PickerDayCell) => {
    if (!cell.inMonth || existingDates.has(cell.iso)) return;
    setError(null);
    setPicked((current) =>
      current.includes(cell.iso) ? current.filter((iso) => iso !== cell.iso) : [...current, cell.iso],
    );
  };

  const handleApply = () => {
    if (picked.length === 0) {
      setError("Tap at least one date to add.");
      return;
    }
    let start: IsoTime | null = null;
    let end: IsoTime | null = null;
    if (startTime.trim().length > 0) {
      const startResult = parseTimeInput(startTime);
      if (startResult.error !== null || startResult.value === null) {
        setError("Enter the start time as HH:MM, e.g. 09:00.");
        return;
      }
      start = startResult.value;
    }
    if (endTime.trim().length > 0) {
      const endResult = parseTimeInput(endTime);
      if (endResult.error !== null || endResult.value === null) {
        setError("Enter the end time as HH:MM, e.g. 17:00.");
        return;
      }
      end = endResult.value;
    }
    if (start && end && end <= start) {
      setError(getScheduleTimeHint(start, end) ?? "End time must be after the start time.");
      return;
    }
    const trimmedNote = note.trim().length > 0 ? note.trim() : null;
    const stamp = Date.now().toString(36);
    const additions: JobScheduleEntry[] = picked
      .filter((iso) => !existingDates.has(iso))
      .sort((a, b) => a.localeCompare(b))
      .map((iso, index) => ({
        id: `sched_${iso}_${stamp}${index}`,
        date: iso,
        start_time: start,
        end_time: end,
        note: trimmedNote,
      }));
    if (additions.length === 0) {
      setError("Those dates are already on the schedule.");
      return;
    }
    onApply([...entries, ...additions].sort((a, b) => a.date.localeCompare(b.date)));
    onClose();
  };

  const pickedLabel = picked
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((iso) => formatShortDate(iso, todayIso))
    .join(", ");
  const timeHint = getScheduleTimeHint(startTime, endTime);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close schedule picker"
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
              Pick schedule dates
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close schedule picker"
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
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <View className="flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-2 py-2">
              <Pressable
                onPress={() => setMonthKey((current) => shiftPickerMonth(current, -1))}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                hitSlop={8}
                className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
              >
                <Ionicons name="chevron-back" size={18} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
              <Text className="font-inter-semibold text-sm text-text-primary">
                {getPickerMonthLabel(monthKey)}
              </Text>
              <Pressable
                onPress={() => setMonthKey((current) => shiftPickerMonth(current, 1))}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={8}
                className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
              >
                <Ionicons name="chevron-forward" size={18} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
            </View>

            <View className="mt-2 flex-row">
              {WEEKDAY_LABELS.map((label, index) => (
                <Text
                  key={`${label}-${index}`}
                  className="flex-1 text-center font-inter-medium text-[11px] text-text-secondary"
                >
                  {label}
                </Text>
              ))}
            </View>

            {weeks.map((week, weekIndex) => (
              <View key={`week-${weekIndex}`} className="mt-1 flex-row">
                {week.map((cell) => {
                  const isPicked = picked.includes(cell.iso);
                  const isExisting = existingDates.has(cell.iso);
                  const selectable = cell.inMonth && !isExisting;
                  return (
                    <View key={cell.iso} className="flex-1 items-center py-0.5">
                      <Pressable
                        onPress={() => toggleDate(cell)}
                        disabled={!selectable}
                        accessibilityRole="button"
                        accessibilityLabel={`${cell.iso}${isExisting ? " already scheduled" : isPicked ? " selected" : ""}`}
                        accessibilityState={{ selected: isPicked, disabled: !selectable }}
                        className={cn(
                          "h-9 w-9 items-center justify-center rounded-full border",
                          isPicked
                            ? "border-primary bg-primary"
                            : isExisting
                              ? "border-border bg-surface-secondary"
                              : cell.inMonth
                                ? "border-transparent"
                                : "border-transparent opacity-30",
                        )}
                      >
                        <Text
                          className={cn(
                            "font-inter-medium text-sm",
                            isPicked
                              ? "text-surface"
                              : isExisting
                                ? "text-text-secondary"
                                : cell.iso === todayIso
                                  ? "text-primary"
                                  : "text-text-primary",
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

            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              {picked.length === 0
                ? "Tap dates to add them. Greyed dates are already scheduled."
                : `${picked.length} date${picked.length === 1 ? "" : "s"} picked: ${pickedLabel}`}
            </Text>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <TimeField
                  label="Start time (optional)"
                  value={startTime}
                  onChange={(value) => {
                    setStartTime(value);
                    setError(null);
                  }}
                  placeholder="Pick start"
                  allowClear
                  accessibilityLabel="Start time"
                />
              </View>
              <View className="flex-1">
                <TimeField
                  label="End time (optional)"
                  value={endTime}
                  onChange={(value) => {
                    setEndTime(value);
                    setError(null);
                  }}
                  placeholder="Pick end"
                  allowClear
                  accessibilityLabel="End time"
                />
              </View>
            </View>
            {timeHint ? (
              <Text className="mt-1 font-inter-regular text-xs text-warning">{timeHint}</Text>
            ) : (
              <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                Leave both blank for an all-day shift.
              </Text>
            )}

            <QuickTextField
              label="Note (optional)"
              value={note}
              onChangeText={(value) => {
                setNote(value);
                setError(null);
              }}
              placeholder="e.g. Opening shift"
              editable
            />

            <QuickSaveButton
              label={
                picked.length > 0
                  ? `Add ${picked.length} schedule date${picked.length === 1 ? "" : "s"}`
                  : "Add schedule dates"
              }
              saving={false}
              onPress={handleApply}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

