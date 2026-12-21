import { Pressable, Text, View } from "react-native";

import { StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import {
  formatPaySummary,
  formatPercentValue,
  getJobTypeLabel,
  getNextPayday,
} from "@/lib/workRules";
import { tabularNums } from "@/theme/tokens";
import type { JobRow as JobRowData } from "@/types/contracts";

export type JobRowProps = {
  job: JobRowData;
  todayIso: string;
  monthNet: number | undefined;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
};

/**
 * Flat Work job row (v1.5 UI 2): hairline-divided row inside a GroupedCard —
 * sage/neutral status dot, job name, middot meta (type · pay · next payday),
 * right-aligned this-month net (tabular), tax caption, and tiny Edit /
 * Archive|Restore text actions. Tapping the row opens the edit modal.
 */
export function JobRow({
  job,
  todayIso,
  monthNet,
  divider = false,
  onEdit,
  onToggleActive,
}: JobRowProps) {
  const payday = job.is_active ? getNextPayday(job, todayIso) : null;
  const metaParts = [
    getJobTypeLabel(job.job_type),
    formatPaySummary(job),
    payday ? `Next payday ${formatShortDate(payday, todayIso)}` : null,
  ].filter((part): part is string => Boolean(part));
  const taxCaption = `${formatPercentValue(job.income_tax_pct)}% income tax · ${formatPercentValue(job.deductions_pct)}% deductions · ${formatCAD(job.deductions_fixed)} fixed/mo`;
  const extraLine = [
    job.location,
    job.schedule_notes,
    job.schedule_date ? `Next scheduled ${formatShortDate(job.schedule_date, todayIso)}` : null,
  ]
    .filter((part) => Boolean(part))
    .join(" · ");
  const showNet = job.is_active && monthNet !== undefined;

  return (
    <View className={cn("px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${job.name}`}
        className="flex-row items-center active:opacity-70"
      >
        <StatusDot tone={job.is_active ? "sage" : "neutral"} size={7} className="mr-2.5" />
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {job.name}
          </Text>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {metaParts.join(" · ")}
          </Text>
        </View>
        <View className="items-end">
          <Text
            style={tabularNums}
            className={cn(
              "font-inter-semibold text-sm",
              showNet ? "text-text-primary" : "text-text-secondary",
            )}
          >
            {showNet ? formatCAD(monthNet) : "—"}
          </Text>
          <Text className="mt-0.5 font-inter-regular text-[10px] text-text-secondary">
            this mo net
          </Text>
        </View>
      </Pressable>

      {extraLine ? (
        <Text className="mt-1.5 font-inter-regular text-[11px] text-text-secondary">
          {extraLine}
        </Text>
      ) : null}

      <View className="mt-1.5 flex-row items-center justify-between">
        <Text
          className="flex-1 pr-2 font-inter-regular text-[11px] text-text-secondary"
          numberOfLines={2}
        >
          {taxCaption}
        </Text>
        <View className="flex-row items-center gap-4">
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
    </View>
  );
}
