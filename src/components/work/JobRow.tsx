import { Pressable, Text, View } from "react-native";

import { StatusDot } from "@/components/ui";
import { getTodayIso } from "@/lib/calendarPickerRules";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import { formatScheduleEntryTime, getNextScheduleEntry, parseScheduleEntries } from "@/lib/workRules";
import { tabularNums } from "@/theme/tokens";
import type { JobRow as JobRowData } from "@/types/contracts";

export type JobRowProps = {
  job: JobRowData;
  monthNet: number | undefined;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  /** Open the job detail sheet (whole top row is pressable). */
  onDetail: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
};

/**
 * Flat Work job row (v1.5 UI 2, tightened in v1.5.2): hairline-divided row
 * inside a GroupedCard with just a status dot + job title and the right-aligned
 * this-month net (tabular). Tax, address, schedule, and deduction details moved
 * to the job detail sheet; Edit and Archive/Restore stay bottom-right.
 */
export function JobRow({
  job,
  monthNet,
  divider = false,
  onDetail,
  onEdit,
  onToggleActive,
}: JobRowProps) {
  const showNet = job.is_active && monthNet !== undefined;
  const todayIso = getTodayIso();
  const scheduleEntries = parseScheduleEntries(job.schedule_entries ?? []);
  const nextEntry = job.is_active ? getNextScheduleEntry(scheduleEntries, todayIso) : null;

  return (
    <View className={cn("px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onDetail}
        accessibilityRole="button"
        accessibilityLabel={`Open details for ${job.name}`}
        accessibilityHint="Shows pay, schedule, tax, and deduction details"
        className="flex-row items-center active:opacity-70"
      >
        <StatusDot tone={job.is_active ? "sage" : "neutral"} size={7} className="mr-2.5" />
        <Text
          className="flex-1 pr-3 font-inter-medium text-sm text-text-primary"
          numberOfLines={1}
        >
          {job.name}
        </Text>
        <View className="items-end">
          <Text
            style={tabularNums}
            className={cn(
              "font-inter-semibold text-sm",
              showNet ? "text-text-primary" : "text-text-secondary",
            )}
          >
            {showNet ? formatCAD(monthNet) : "\u2014"}
          </Text>
          <Text className="mt-0.5 font-inter-regular text-[10px] text-text-secondary">
            this mo net
          </Text>
        </View>
      </Pressable>

      {nextEntry ? (
        <Text
          className="mt-1 font-inter-regular text-xs text-text-secondary"
          numberOfLines={1}
        >
          Next shift · {formatShortDate(nextEntry.date, todayIso)}
          {nextEntry.start_time || nextEntry.end_time
            ? ` · ${formatScheduleEntryTime(nextEntry)}`
            : ""}
          {nextEntry.note ? ` · ${nextEntry.note}` : ""}
        </Text>
      ) : null}

      <View className="mt-2 flex-row items-center justify-end gap-5">
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${job.name}`}
          hitSlop={6}
          className="active:opacity-70"
        >
          <Text className="font-inter-semibold text-xs text-primary">Edit</Text>
        </Pressable>
        <Pressable
          onPress={onToggleActive}
          accessibilityRole="button"
          accessibilityLabel={job.is_active ? `Archive ${job.name}` : `Restore ${job.name}`}
          hitSlop={6}
          className="active:opacity-70"
        >
          <Text className="font-inter-semibold text-xs text-text-secondary">
            {job.is_active ? "Archive" : "Restore"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
