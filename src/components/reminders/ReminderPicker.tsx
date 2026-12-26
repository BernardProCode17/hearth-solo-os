import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickTextField } from "@/components/quick-create/FormControls";
import { DropdownField } from "@/components/settings/DropdownField";
import { CalendarDateField, InlineError, SegmentedControl, TimeField } from "@/components/ui";
import { useReminders } from "@/context/RemindersContext";
import { cn } from "@/lib/cn";
import {
  ITEM_REMINDER_PRESETS,
  MAX_ITEM_REMINDERS,
  REMINDER_UNIT_OPTIONS,
  computeItemReminderTrigger,
  createAbsoluteReminder,
  createRelativeReminder,
  formatItemReminderLabel,
  formatReminderWhen,
  isReminderUnit,
  validateItemReminders,
  type ReminderPreset,
} from "@/lib/itemReminderRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { keepwellTokens } from "@/theme/tokens";
import type { ItemReminder, ReminderOffsetUnit } from "@/types/contracts";

type PickerMode = "offset" | "exact";

const MODE_OPTIONS: { value: PickerMode; label: string }[] = [
  { value: "offset", label: "Before due" },
  { value: "exact", label: "Exact date & time" },
];

export type ReminderPickerProps = {
  value: ItemReminder[];
  onChange: (next: ItemReminder[]) => void;
  /** Date the "before" offsets count back from (null → offsets need a date first). */
  baseAt: Date | null;
  /** Human label for that base date/time, e.g. "Dec 26 at 9:00 AM". */
  baseLabel: string | null;
  disabled?: boolean;
};

/**
 * Per-item date reminder picker (v1.8.1): quick preset chips, a custom offset
 * (any whole number + Minutes/Hours/Days/Weeks), or an exact date & time —
 * multiple reminders per item, each removable. Lives inside the Task and
 * Calendar event create / edit forms.
 */
export function ReminderPicker({
  value,
  onChange,
  baseAt,
  baseLabel,
  disabled = false,
}: ReminderPickerProps) {
  const reminders = useReminders();
  const [mode, setMode] = useState<PickerMode>("offset");
  const [customAmount, setCustomAmount] = useState("15");
  const [customUnit, setCustomUnit] = useState<ReminderOffsetUnit>("minutes");
  const [exactDate, setExactDate] = useState(() => getLocalTodayIso());
  const [exactTime, setExactTime] = useState("09:00");
  const [error, setError] = useState<string | null>(null);

  const helper =
    baseAt && baseLabel
      ? `"Before" reminders count back from ${baseLabel}. Add as many as you like (up to ${MAX_ITEM_REMINDERS}).`
      : `Pick a date (and time) above to use "before" reminders — you can still add an exact date and time.`;

  const isPresetSelected = (preset: ReminderPreset) =>
    value.some(
      (reminder) =>
        reminder.kind === "relative" &&
        reminder.amount === preset.amount &&
        reminder.unit === preset.unit,
    );

  const addReminder = (reminder: ItemReminder): boolean => {
    if (value.length >= MAX_ITEM_REMINDERS) {
      setError(`Keep up to ${MAX_ITEM_REMINDERS} reminders per item.`);
      return false;
    }
    const validationError = validateItemReminders([reminder], baseAt);
    if (validationError) {
      setError(validationError);
      return false;
    }
    const triggerAt = computeItemReminderTrigger(baseAt, reminder);
    if (!triggerAt || triggerAt.getTime() <= Date.now()) {
      setError("That reminder is already in the past — pick a later time.");
      return false;
    }
    setError(null);
    onChange([...value, reminder]);
    return true;
  };

  const handlePresetPress = (preset: ReminderPreset) => {
    if (disabled) return;
    const existing = value.find(
      (reminder) =>
        reminder.kind === "relative" &&
        reminder.amount === preset.amount &&
        reminder.unit === preset.unit,
    );
    if (existing) {
      setError(null);
      onChange(value.filter((reminder) => reminder.id !== existing.id));
      return;
    }
    if (!baseAt) {
      setError("Add a due date (or date and time) to use reminders before the due date.");
      return;
    }
    addReminder(createRelativeReminder(preset.amount, preset.unit));
  };

  const handleAddCustom = () => {
    if (disabled) return;
    const amount = Number(customAmount.trim());
    if (!Number.isInteger(amount) || amount <= 0) {
      setError("Enter a whole number above 0 for the custom offset.");
      return;
    }
    if (addReminder(createRelativeReminder(amount, customUnit))) setCustomAmount("15");
  };

  const handleAddExact = () => {
    if (disabled) return;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exactDate.trim());
    const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(exactTime.trim());
    if (!match || !timeMatch) {
      setError("Pick a date and time for this reminder.");
      return;
    }
    const at = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(timeMatch[1]),
      Number(timeMatch[2]),
      0,
      0,
    );
    if (Number.isNaN(at.getTime())) {
      setError("Pick a valid date and time for this reminder.");
      return;
    }
    addReminder(createAbsoluteReminder(at.toISOString()));
  };

  const handleRemove = (reminderId: string) => {
    if (disabled) return;
    setError(null);
    onChange(value.filter((reminder) => reminder.id !== reminderId));
  };

  return (
    <View className="mt-4">
      <Text className="font-inter-medium text-sm text-text-secondary">Reminders</Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">{helper}</Text>

      <SegmentedControl className="mt-2" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      {mode === "offset" ? (
        <>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {ITEM_REMINDER_PRESETS.map((preset) => {
              const selected = isPresetSelected(preset);
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => handlePresetPress(preset)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  accessibilityLabel={`Reminder ${preset.label}`}
                  className={cn(
                    "rounded-full border px-3 py-1.5 active:opacity-80",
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
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row items-start gap-2">
            <View className="flex-1">
              <QuickTextField
                label="Custom offset"
                value={customAmount}
                onChangeText={(next) => {
                  setCustomAmount(next);
                  setError(null);
                }}
                placeholder="e.g. 45"
                keyboardType="number-pad"
                editable={!disabled}
              />
            </View>
            <View className="flex-1">
              <DropdownField
                label="Unit"
                value={customUnit}
                options={REMINDER_UNIT_OPTIONS}
                onChange={(next) => {
                  if (isReminderUnit(next)) {
                    setCustomUnit(next);
                    setError(null);
                  }
                }}
                disabled={disabled}
                presentation="inline"
              />
            </View>
          </View>

          <Pressable
            onPress={handleAddCustom}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Add custom offset reminder"
            className={cn(
              "mt-2 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
              disabled && "opacity-60",
            )}
          >
            <Ionicons name="add" size={15} color={keepwellTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-sm text-primary">Add offset</Text>
          </Pressable>
        </>
      ) : (
        <>
          <CalendarDateField
            label="Reminder date"
            value={exactDate}
            onChange={(iso) => {
              setExactDate(iso);
              setError(null);
            }}
            placeholder="Pick a reminder date"
            disabled={disabled}
          />
          <TimeField
            label="Reminder time"
            value={exactTime}
            onChange={(next) => {
              setExactTime(next);
              setError(null);
            }}
            disabled={disabled}
          />
          <Pressable
            onPress={handleAddExact}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Add exact reminder"
            className={cn(
              "mt-3 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
              disabled && "opacity-60",
            )}
          >
            <Ionicons name="add" size={15} color={keepwellTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-sm text-primary">Add reminder</Text>
          </Pressable>
        </>
      )}

      {error ? <InlineError message={error} className="mt-2" /> : null}

      {value.length > 0 ? (
        <View className="mt-3 overflow-hidden rounded-xl border border-border bg-surface">
          {value.map((reminder, index) => {
            const triggerAt = computeItemReminderTrigger(baseAt, reminder);
            const label = formatItemReminderLabel(reminder);
            const triggerLine = !triggerAt
              ? reminder.kind === "relative"
                ? "Needs a due date — add one or remove this reminder."
                : "Reminder"
              : triggerAt.getTime() <= Date.now()
                ? `Already past (${formatReminderWhen(triggerAt)}) — skipped`
                : `Fires ${formatReminderWhen(triggerAt)}`;
            return (
              <View
                key={reminder.id}
                className={cn(
                  "flex-row items-center px-3 py-2.5",
                  index > 0 && "border-t border-border",
                )}
              >
                <Ionicons
                  name="notifications-outline"
                  size={15}
                  color={keepwellTokens.colors.primary}
                />
                <View className="ml-2 flex-1 pr-2">
                  <Text className="font-inter-semibold text-sm text-text-primary">{label}</Text>
                  <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
                    {triggerLine}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleRemove(reminder.id)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove reminder ${label}`}
                  hitSlop={8}
                  className={cn(
                    "h-7 w-7 items-center justify-center rounded-full bg-surface-secondary active:opacity-80",
                    disabled && "opacity-60",
                  )}
                >
                  <Ionicons name="close" size={15} color={keepwellTokens.colors.textPrimary} />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          No reminders yet — reminders are stored with this item.
        </Text>
      )}

      {reminders.infoNote ? (
        <Text className="mt-2 font-inter-regular text-[11px] text-text-secondary">
          {reminders.infoNote}
        </Text>
      ) : null}
    </View>
  );
}
