import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusDot, type StatusDotTone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { countItemReminders } from "@/lib/itemReminderRules";
import { getDueDateLabel, getRecurrenceLabel, isTaskOverdue } from "@/lib/taskRules";
import { keepwellTokens } from "@/theme/tokens";
import type { EnergyLevel, IsoDate, TaskRow as TaskRowData } from "@/types/contracts";

export type TaskRowProps = {
  task: TaskRowData;
  todayIso: IsoDate;
  pending: boolean;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider: boolean;
  onToggle: () => void;
  /** v1.8.1: tap the row body to open the Edit Task modal. */
  onPress?: () => void;
};

const ENERGY_TONE: Record<EnergyLevel, StatusDotTone> = {
  low: "sage",
  medium: "amber",
  high: "danger",
};

const ENERGY_LABEL: Record<EnergyLevel, string> = {
  low: "Low energy",
  medium: "Medium energy",
  high: "High energy",
};

/**
 * Shared flat task row (v1.5 UI): checkbox toggle, title, and a subtle energy
 * priority dot + middot metadata (due label · recurrence) instead of pill
 * badges. Lives inside a `GroupedCard` with hairline dividers. Used by Today
 * (Focus today), Plan (Tasks) and the Plan calendar agenda.
 */
export function TaskRow({ task, todayIso, pending, divider, onToggle, onPress }: TaskRowProps) {
  const overdue = isTaskOverdue(task, todayIso);
  const reminderCount = countItemReminders(task.reminders);
  const dueLabel = getDueDateLabel(task.due_date, todayIso);
  const recurrenceLabel = getRecurrenceLabel(task.recurrence);
  const metaParts = [dueLabel, recurrenceLabel, task.category].filter((part): part is string =>
    Boolean(part),
  );

  return (
    <View
      className={cn(
        "flex-row items-center px-4 py-3",
        divider && "border-t border-border",
        task.completed && "opacity-60",
      )}
    >
      <Pressable
        onPress={onToggle}
        disabled={pending}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed, disabled: pending }}
        accessibilityLabel={`${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.title}`}
        className="mr-3 active:opacity-70"
      >
        <View
          className={cn(
            "h-5 w-5 items-center justify-center rounded-full border-2",
            task.completed ? "border-primary bg-primary" : "border-border-strong bg-surface",
            pending && "opacity-60",
          )}
        >
          {pending ? (
            <ActivityIndicator
              size="small"
              color={
                task.completed ? keepwellTokens.colors.surface : keepwellTokens.colors.primary
              }
            />
          ) : task.completed ? (
            <Ionicons name="checkmark" size={12} color={keepwellTokens.colors.surface} />
          ) : null}
        </View>
      </Pressable>

      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={`Edit task ${task.title}`}
        className="flex-1 active:opacity-70"
      >
        <Text
          className={cn(
            "font-inter-medium text-sm",
            task.completed ? "text-text-secondary line-through" : "text-text-primary",
          )}
          numberOfLines={2}
        >
          {task.title}
        </Text>
        <View className="mt-1 flex-row items-center">
          <StatusDot tone={ENERGY_TONE[task.energy_level]} size={6} />
          <Text className="ml-1.5 font-inter-regular text-[11px] text-text-secondary">
            {ENERGY_LABEL[task.energy_level]}
          </Text>
          {metaParts.length > 0 ? (
            <Text
              className={cn(
                "ml-1.5 font-inter-regular text-[11px]",
                overdue && !task.completed ? "text-error" : "text-text-secondary",
              )}
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              · {metaParts.join(" · ")}
            </Text>
          ) : null}
          {reminderCount > 0 ? (
            <Ionicons
              name="notifications-outline"
              size={11}
              color={keepwellTokens.colors.primary}
              style={{ marginLeft: 6 }}
            />
          ) : null}
        </View>
        {task.notes ? (
          <Text className="mt-1 font-inter-regular text-xs text-text-secondary" numberOfLines={1}>
            {task.notes}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}
