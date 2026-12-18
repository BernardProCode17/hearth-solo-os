import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, EnergyPill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getDueDateLabel, getRecurrenceLabel, isTaskOverdue } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, TaskRow } from "@/types/contracts";

export type TaskItemProps = {
  task: TaskRow;
  todayIso: IsoDate;
  onToggle: () => void;
  pending?: boolean;
};

/**
 * Task row used by Today (#2) and Plan (#7): checkbox + title + energy pill,
 * due-date label, recurrence badge, and optional notes.
 */
export function TaskItem({ task, todayIso, onToggle, pending = false }: TaskItemProps) {
  const overdue = isTaskOverdue(task, todayIso);
  const dueLabel = getDueDateLabel(task.due_date, todayIso);
  const recurrenceLabel = getRecurrenceLabel(task.recurrence);

  return (
    <View
      className={cn(
        "flex-row items-start rounded-2xl border border-border bg-surface p-4",
        task.completed && "opacity-70",
      )}
    >
      <Pressable
        onPress={onToggle}
        disabled={pending}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed, disabled: pending }}
        accessibilityLabel={`${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.title}`}
        className="mr-3 mt-0.5 active:opacity-70"
      >
        <View
          className={cn(
            "h-6 w-6 items-center justify-center rounded-full border-2",
            task.completed ? "border-success bg-success" : "border-border-strong bg-surface",
            pending && "opacity-60",
          )}
        >
          {pending ? (
            <ActivityIndicator
              size="small"
              color={
                task.completed
                  ? hearthTokens.colors.surface
                  : hearthTokens.colors.primary
              }
            />
          ) : task.completed ? (
            <Ionicons name="checkmark" size={14} color={hearthTokens.colors.surface} />
          ) : null}
        </View>
      </Pressable>

      <View className="flex-1">
        <Text
          className={cn(
            "font-inter-semibold text-base",
            task.completed ? "text-text-secondary line-through" : "text-text-primary",
          )}
        >
          {task.title}
        </Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          <EnergyPill level={task.energy_level} />
          <Text
            className={cn(
              "font-inter-regular text-xs",
              overdue ? "text-error" : "text-text-secondary",
            )}
          >
            {dueLabel}
          </Text>
          {recurrenceLabel ? <Badge label={recurrenceLabel} tone="primary" /> : null}
          {task.category ? (
            <Text className="font-inter-regular text-xs text-text-secondary">
              · {task.category}
            </Text>
          ) : null}
        </View>
        {task.notes ? (
          <Text
            className="mt-1.5 font-inter-regular text-sm text-text-secondary"
            numberOfLines={2}
          >
            {task.notes}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
