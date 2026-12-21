import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { TaskRow } from "@/components/tasks/TaskRow";
import { EmptyState, GroupedCard, StatusDot } from "@/components/ui";
import type {
  CalendarBillItem,
  CalendarEventItem,
  CalendarItem,
} from "@/lib/calendarRules";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatLongDate } from "@/lib/taskRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type { BillRecurrence, IsoDate, TaskRow as TaskRowData } from "@/types/contracts";

export type CalendarAgendaProps = {
  selectedDate: IsoDate;
  todayIso: IsoDate;
  items: CalendarItem[];
  tasksById: Map<string, TaskRowData>;
  pendingIds: string[];
  onToggleTask: (task: TaskRowData) => void;
};

const BILL_RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  one_time: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/**
 * Selected-day agenda (v1.5 UI 2): one grouped hairline card with flat rows —
 * tasks (shared TaskRow with checkbox + energy dot), events, and bills (subtle
 * status dot + middot meta, right-aligned tabular amount).
 */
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
      <View className="mb-2.5 flex-row items-center">
        <Text className="flex-1 font-inter-semibold text-base text-text-primary">
          {formatLongDate(selectedDate)}
        </Text>
        {isToday ? (
          <View className="flex-row items-center">
            <StatusDot tone="sage" size={7} />
            <Text className="ml-1.5 font-inter-medium text-xs text-primary">Today</Text>
          </View>
        ) : null}
      </View>

      {items.length === 0 ? (
        <EmptyState
          icon="calendar-clear-outline"
          title="Nothing scheduled"
          description="No tasks, events, or bills on this day."
          className="py-8"
        />
      ) : (
        <GroupedCard>
          {items.map((item, index) => {
            const divider = index > 0;
            if (item.type === "task") {
              const task = tasksById.get(item.sourceId);
              if (!task) return null;
              return (
                <TaskRow
                  key={item.id}
                  task={task}
                  todayIso={todayIso}
                  pending={pendingIds.includes(task.id)}
                  divider={divider}
                  onToggle={() => onToggleTask(task)}
                />
              );
            }
            if (item.type === "event") {
              return <CalendarEventRow key={item.id} item={item} divider={divider} />;
            }
            return <CalendarBillRow key={item.id} item={item} divider={divider} />;
          })}
        </GroupedCard>
      )}
    </View>
  );
}

function CalendarEventRow({ item, divider }: { item: CalendarEventItem; divider: boolean }) {
  const timeLabel = item.all_day ? "All day" : (item.timeLabel ?? "Scheduled");
  const meta = ["Event", timeLabel, item.location].filter((part) => Boolean(part)).join(" · ");

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-success-soft">
        <Ionicons name="calendar-outline" size={15} color={hearthTokens.colors.success} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {item.title}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary" numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </View>
  );
}

function CalendarBillRow({ item, divider }: { item: CalendarBillItem; divider: boolean }) {
  const meta = [BILL_RECURRENCE_LABELS[item.recurrence], item.is_paid ? "Paid" : "Due"].join(
    " · ",
  );

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-warning-soft">
        <Ionicons name="receipt-outline" size={15} color={hearthTokens.colors.warning} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {item.title}
        </Text>
        <View className="mt-0.5 flex-row items-center">
          <StatusDot tone={item.is_paid ? "sage" : "amber"} size={6} />
          <Text className="ml-1.5 font-inter-regular text-[11px] text-text-secondary">
            Bill · {meta}
          </Text>
        </View>
      </View>
      <Text style={tabularNums} className="ml-2 font-inter-semibold text-sm text-text-primary">
        {formatCAD(item.amount)}
      </Text>
    </View>
  );
}
