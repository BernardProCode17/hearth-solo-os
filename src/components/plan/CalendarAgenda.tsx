import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { TaskRow } from "@/components/tasks/TaskRow";
import { EmptyState, GroupedCard, StatusDot } from "@/components/ui";
import type {
  CalendarBillItem,
  CalendarEventItem,
  CalendarItem,
  CalendarReminderItem,
} from "@/lib/calendarRules";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatLongDate } from "@/lib/taskRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { BillRecurrence, IsoDate, TaskRow as TaskRowData } from "@/types/contracts";

export type CalendarAgendaProps = {
  selectedDate: IsoDate;
  todayIso: IsoDate;
  items: CalendarItem[];
  tasksById: Map<string, TaskRowData>;
  pendingIds: string[];
  onToggleTask: (task: TaskRowData) => void;
  /** v1.8.1: tap a task row to open the Edit Task modal. */
  onEditTask?: (task: TaskRowData) => void;
  /** v1.8.1: tap an event row to open the Edit Event modal. */
  onEditEvent?: (item: CalendarEventItem) => void;
  /** v1.7.0: open the screen that owns a home/work reminder item. */
  onOpenReminder?: (item: CalendarReminderItem) => void;
};

const BILL_RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  one_time: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

const REMINDER_META: Record<
  CalendarReminderItem["type"],
  { icon: "car-outline" | "home-outline" | "construct-outline" | "card-outline" | "briefcase-outline"; tone: string }
> = {
  vehicle: { icon: "car-outline", tone: "text-text-secondary" },
  lease: { icon: "home-outline", tone: "text-text-secondary" },
  maintenance: { icon: "construct-outline", tone: "text-error" },
  id_card: { icon: "card-outline", tone: "text-error" },
  work: { icon: "briefcase-outline", tone: "text-primary" },
};

const REMINDER_SOURCE_LABELS: Record<CalendarReminderItem["type"], string> = {
  vehicle: "Vehicle",
  lease: "Lease",
  maintenance: "Maintenance",
  id_card: "ID card",
  work: "Work",
};

/**
 * Selected-day agenda (v1.5 UI 2, extended in v1.7.0 / v1.8.1): one grouped
 * hairline card with flat rows — tasks (shared TaskRow with checkbox + energy
 * dot; tap the row to edit), events (tap to edit, bell when the event has
 * per-item reminders), bills, and home/work record rows (vehicle, lease,
 * maintenance, ID expiry, work shifts) that tap through to their screen.
 * v1.8.1: per-record reminder bells were removed — reminders now live on
 * Tasks and Calendar events.
 */
export function CalendarAgenda({
  selectedDate,
  todayIso,
  items,
  tasksById,
  pendingIds,
  onToggleTask,
  onEditTask,
  onEditEvent,
  onOpenReminder,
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
          description="No tasks, events, bills, or home dates on this day."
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
                  onPress={onEditTask ? () => onEditTask(task) : undefined}
                />
              );
            }
            if (item.type === "event") {
              return (
                <CalendarEventRow
                  key={item.id}
                  item={item}
                  divider={divider}
                  onPress={onEditEvent ? () => onEditEvent(item) : undefined}
                />
              );
            }
            if (item.type === "bill") {
              return <CalendarBillRow key={item.id} item={item} divider={divider} />;
            }
            return (
              <CalendarReminderRow
                key={item.id}
                item={item}
                divider={divider}
                onOpen={onOpenReminder ? () => onOpenReminder(item) : undefined}
              />
            );
          })}
        </GroupedCard>
      )}
    </View>
  );
}

function CalendarReminderRow({
  item,
  divider,
  onOpen,
}: {
  item: CalendarReminderItem;
  divider: boolean;
  onOpen?: () => void;
}) {
  const meta = REMINDER_META[item.type];
  const detailParts = [
    REMINDER_SOURCE_LABELS[item.type],
    item.label,
    item.timeLabel,
    item.detail,
  ].filter((part): part is string => Boolean(part));

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onOpen}
        disabled={!onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open ${REMINDER_SOURCE_LABELS[item.type]} ${item.title}`}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary">
          <Ionicons name={meta.icon} size={15} color={keepwellTokens.colors.textSecondary} />
        </View>
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {item.title}
          </Text>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {detailParts.join(" · ")}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

function CalendarEventRow({
  item,
  divider,
  onPress,
}: {
  item: CalendarEventItem;
  divider: boolean;
  onPress?: () => void;
}) {
  const timeLabel = item.all_day ? "All day" : (item.timeLabel ?? "Scheduled");
  const reminderMeta =
    item.reminderCount > 0
      ? `${item.reminderCount} reminder${item.reminderCount === 1 ? "" : "s"}`
      : null;
  const meta = ["Event", timeLabel, item.location, reminderMeta]
    .filter((part) => Boolean(part))
    .join(" · ");

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={`Edit event ${item.title}`}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-success-soft">
          <Ionicons name="calendar-outline" size={15} color={keepwellTokens.colors.success} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {item.title}
          </Text>
          <View className="mt-0.5 flex-row items-center">
            {item.reminderCount > 0 ? (
              <Ionicons
                name="notifications-outline"
                size={11}
                color={keepwellTokens.colors.primary}
                style={{ marginRight: 4 }}
              />
            ) : null}
            <Text
              className="font-inter-regular text-[11px] text-text-secondary"
              numberOfLines={1}
            >
              {meta}
            </Text>
          </View>
        </View>
      </Pressable>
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
        <Ionicons name="receipt-outline" size={15} color={keepwellTokens.colors.warning} />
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
