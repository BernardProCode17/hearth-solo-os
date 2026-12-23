import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import {
  getBillDotState,
  type CalendarDayCell,
  type CalendarItemType,
  type CalendarMonthModel,
} from "@/lib/calendarRules";
import { formatLongDate } from "@/lib/taskRules";
import { tabularNums } from "@/theme/tokens";
import type { IsoDate } from "@/types/contracts";

export type CalendarGridProps = {
  model: CalendarMonthModel;
  selectedDate: IsoDate;
  onSelectDate: (cell: CalendarDayCell) => void;
};

const DOT_CLASS: Record<CalendarItemType, string> = {
  task: "bg-primary",
  event: "bg-success",
  bill: "bg-warning",
  work: "bg-primary",
  maintenance: "bg-error",
  lease: "bg-success",
  vehicle: "bg-text-secondary",
  id_card: "bg-error",
};

const LEGEND: { label: string; dotClassName: string }[] = [
  { label: "Tasks", dotClassName: "bg-primary" },
  { label: "Events", dotClassName: "bg-success" },
  { label: "Bills due", dotClassName: "bg-warning" },
  { label: "Bills paid", dotClassName: "bg-success" },
  { label: "Work", dotClassName: "bg-primary" },
  { label: "Home & ID dates", dotClassName: "bg-error" },
  { label: "Lease & vehicle", dotClassName: "bg-text-secondary" },
];

/** Monthly calendar grid (5/6 weeks) with type-colored dot indicators. */
export function CalendarGrid({ model, selectedDate, onSelectDate }: CalendarGridProps) {
  return (
    <View className="rounded-2xl border border-border bg-surface p-2">
      <View className="flex-row">
        {model.weekdayLabels.map((label) => (
          <View key={label} className="flex-1 items-center py-1.5">
            <Text className="font-inter-medium text-xs text-text-secondary">{label}</Text>
          </View>
        ))}
      </View>

      {model.weeks.map((week, weekIndex) => (
        <View key={`week-${weekIndex}`} className="flex-row">
          {week.map((cell) => (
            <DayCell
              key={cell.date}
              cell={cell}
              selected={cell.date === selectedDate}
              onPress={() => onSelectDate(cell)}
            />
          ))}
        </View>
      ))}

      <View className="mt-2 flex-row flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-border pt-2.5">
        {LEGEND.map((item) => (
          <View key={item.label} className="flex-row items-center">
            <View className={cn("mr-1.5 h-1.5 w-1.5 rounded-full", item.dotClassName)} />
            <Text className="font-inter-regular text-xs text-text-secondary">{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

type DayCellProps = {
  cell: CalendarDayCell;
  selected: boolean;
  onPress: () => void;
};

function DayCell({ cell, selected, onPress }: DayCellProps) {
  const itemSummary =
    cell.totalCount === 0
      ? "no items"
      : `${cell.totalCount} item${cell.totalCount === 1 ? "" : "s"}`;
  const emphasized = selected || cell.isToday;
  const billDotState = getBillDotState(cell.items);

  const dayTextClassName = emphasized
    ? "font-inter-bold text-sm text-primary"
    : cell.isCurrentMonth
      ? "font-inter-medium text-sm text-text-primary"
      : "font-inter-medium text-sm text-text-secondary opacity-60";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatLongDate(cell.date)}, ${itemSummary}`}
      accessibilityState={{ selected }}
      className="flex-1 p-0.5 active:opacity-80"
    >
      <View
        className={cn(
          "h-11 items-center justify-center rounded-xl border",
          selected ? "border-primary bg-primary-soft" : "border-transparent",
          !selected && cell.isToday && "bg-surface-secondary",
          !cell.isCurrentMonth && !selected && "opacity-90",
        )}
      >
        <Text style={tabularNums} className={dayTextClassName}>
          {cell.dayNumber}
        </Text>
        <View className="mt-0.5 h-1.5 flex-row items-center gap-0.5">
          {cell.dots.map((type) => (
            <View
              key={type}
              className={cn(
                "h-1 w-1 rounded-full",
                type === "bill"
                  ? billDotState === "paid"
                    ? "bg-success"
                    : "bg-warning"
                  : DOT_CLASS[type],
              )}
            />
          ))}
        </View>
      </View>
    </Pressable>
  );
}
