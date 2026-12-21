import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { TaskItem } from "@/components/tasks/TaskItem";
import { Badge, EmptyState } from "@/components/ui";
import type {
  CalendarBillItem,
  CalendarEventItem,
  CalendarItem,
} from "@/lib/calendarRules";
import { formatCAD } from "@/lib/formatCAD";
import { formatLongDate } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { BillRecurrence, IsoDate, TaskRow } from "@/types/contracts";

export type CalendarAgendaProps = {
  selectedDate: IsoDate;
  todayIso: IsoDate;
  items: CalendarItem[];
  tasksById: Map<string, TaskRow>;
  pendingIds: string[];
  onToggleTask: (task: TaskRow) => void;
};

const BILL_RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  one_time: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/** Selected-day agenda: tasks (with toggles), events, and bills. */
export function CalendarAgenda({
  selectedDate,
  todayIso,
  items,
  tasksById,
  pendingIds,
  onToggleTask,
}: CalendarAgendaProps) {
  const isToday = selectedDate === todayIso;

  return (
    <View>
      <View className="mb-3 flex-row items-center">
        <Text className="flex-1 font-inter-semibold text-base text-text-primary">
          {formatLongDate(selectedDate)}
        </Text>
        {isToday ? <Badge label="Today" tone="primary" /> : null}
      </View>

      {items.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title="Nothing scheduled"
          description="No tasks, events, or bills on this day."
          className="py-8"
        />
      ) : (
        <View className="gap-3">
          {items.map((item) => {
            if (item.type === "task") {
              const task = tasksById.get(item.sourceId);
              if (!task) return null;
              return (
                <TaskItem
                  key={item.id}
                  task={task}
                  todayIso={todayIso}
                  pending={pendingIds.includes(task.id)}
                  onToggle={() => onToggleTask(task)}
                />
              );
            }
            if (item.type === "event") {
              return <CalendarEventRow key={item.id} item={item} />;
            }
            return <CalendarBillRow key={item.id} item={item} />;
          })}
        </View>
      )}
    </View>
  );
}

function CalendarEventRow({ item }: { item: CalendarEventItem }) {
  const timeLabel = item.all_day ? "All day" : (item.timeLabel ?? "Scheduled");

  return (
    <View className="flex-row items-start rounded-2xl border border-border bg-surface p-4">
      <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-success-soft">
        <Ionicons name="calendar-outline" size={18} color={hearthTokens.colors.success} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-base text-text-primary">{item.title}</Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          <Badge label="Event" tone="success" />
          <Text className="font-inter-regular text-xs text-text-secondary">{timeLabel}</Text>
          {item.location ? (
            <Text className="font-inter-regular text-xs text-text-secondary">
              · {item.location}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function CalendarBillRow({ item }: { item: CalendarBillItem }) {
  return (
    <View className="flex-row items-start rounded-2xl border border-border bg-surface p-4">
      <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-warning-soft">
        <Ionicons name="receipt-outline" size={18} color={hearthTokens.colors.warning} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-base text-text-primary">{item.title}</Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          <Badge label="Bill" tone="warning" />
          <Text className="font-inter-medium text-xs text-text-primary">
            {formatCAD(item.amount)}
          </Text>
          <Text className="font-inter-regular text-xs text-text-secondary">
            {BILL_RECURRENCE_LABELS[item.recurrence]}
          </Text>
          <Badge label={item.is_paid ? "Paid" : "Due"} tone={item.is_paid ? "success" : "error"} />
        </View>
      </View>
    </View>
  );
}
