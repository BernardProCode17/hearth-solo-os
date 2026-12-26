import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { GroupedCard } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import {
  formatHours,
  getPayCycleForJob,
  getShiftPaidHours,
  selectShiftsInPayCycle,
  shiftPayCycle,
  summarizePayCycle,
} from "@/lib/workRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { IsoDate, JobRow, WorkShiftRow } from "@/types/contracts";

export type ShiftPayCycleSectionProps = {
  /** Active jobs, already sorted for display. */
  jobs: JobRow[];
  shifts: WorkShiftRow[];
  todayIso: IsoDate;
  onEditShift: (shift: WorkShiftRow) => void;
  onLogShift: () => void;
};

/**
 * Work → Shifts by pay cycle (v1.9.0, Batch 3): logs are grouped into the pay
 * cycle that contains today for the selected job (pay_frequency + next_payday,
 * falling back to the calendar period) with a gross → net summary, and the
 * ‹ / › arrows walk back through previous pay cycles. Tap a shift to edit it.
 */
export function ShiftPayCycleSection({
  jobs,
  shifts,
  todayIso,
  onEditShift,
  onLogShift,
}: ShiftPayCycleSectionProps) {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [cycleOffset, setCycleOffset] = useState(0);

  useEffect(() => {
    if (jobs.length === 0) {
      setSelectedJobId(null);
      return;
    }
    if (!selectedJobId || !jobs.some((job) => job.id === selectedJobId)) {
      const first = jobs[0];
      if (first) {
        setSelectedJobId(first.id);
        setCycleOffset(0);
      }
    }
  }, [jobs, selectedJobId]);

  const job = jobs.find((entry) => entry.id === selectedJobId) ?? jobs[0] ?? null;

  const cycle = useMemo(() => {
    if (!job) return null;
    const base = getPayCycleForJob(job, todayIso);
    return cycleOffset === 0 ? base : shiftPayCycle(job, base, cycleOffset);
  }, [job, cycleOffset, todayIso]);

  const summary = useMemo(() => {
    if (!job || !cycle) return null;
    return summarizePayCycle(job, shifts, cycle);
  }, [job, shifts, cycle]);

  const inCycle = useMemo(() => {
    if (!job || !cycle) return [];
    return selectShiftsInPayCycle(shifts, job.id, cycle).shifts;
  }, [job, shifts, cycle]);

  if (!job || !cycle || !summary) return null;

  const jobOptions = jobs.map((entry) => ({ value: entry.id, label: entry.name }));
  const isCurrentCycle = cycleOffset === 0;


  return (
    <View className="mt-6">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-sm text-text-secondary">Shifts</Text>
        <Pressable
          onPress={onLogShift}
          accessibilityRole="button"
          accessibilityLabel="Log shift"
          className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
        >
          <Ionicons name="add" size={16} color={keepwellTokens.colors.surface} />
          <Text className="ml-1 font-inter-semibold text-sm text-white">Log shift</Text>
        </Pressable>
      </View>

      {jobs.length > 1 ? (
        <OptionChipGroup
          label="Job"
          options={jobOptions}
          value={job.id}
          onChange={(value) => {
            setSelectedJobId(value);
            setCycleOffset(0);
          }}
        />
      ) : null}

      <GroupedCard className="mt-3">
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable
            onPress={() => setCycleOffset((current) => current - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous pay cycle"
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-70"
          >
            <Ionicons name="chevron-back" size={16} color={keepwellTokens.colors.textPrimary} />
          </Pressable>
          <View className="flex-1 items-center px-2">
            <Text className="font-inter-semibold text-sm text-text-primary" numberOfLines={1}>
              {cycle.label}
            </Text>
            <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
              {isCurrentCycle ? "Current pay cycle" : "Previous pay cycle"}
              {cycle.paydayIso ? ` · paid ${formatShortDate(cycle.paydayIso, todayIso)}` : ""}
            </Text>
          </View>
          <Pressable
            onPress={() => setCycleOffset((current) => Math.min(0, current + 1))}
            disabled={isCurrentCycle}
            accessibilityRole="button"
            accessibilityLabel="Next pay cycle"
            accessibilityState={{ disabled: isCurrentCycle }}
            hitSlop={8}
            className={cn(
              "h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-70",
              isCurrentCycle && "opacity-40",
            )}
          >
            <Ionicons name="chevron-forward" size={16} color={keepwellTokens.colors.textPrimary} />
          </Pressable>
        </View>


        <View className="flex-row border-t border-border px-4 py-3">
          <View className="flex-1 pr-2">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Hours</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-base text-text-primary"
            >
              {formatHours(summary.hours)}
            </Text>
            <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
              {summary.shiftCount} {summary.shiftCount === 1 ? "shift" : "shifts"}
            </Text>
          </View>
          <View className="flex-1 border-l border-border px-2">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Gross</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-base text-text-primary"
            >
              {formatCAD(summary.gross)}
            </Text>
          </View>
          <View className="flex-1 border-l border-border pl-2">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Net</Text>
            <Text style={tabularNums} className="mt-0.5 font-inter-bold text-base text-primary">
              {formatCAD(summary.net)}
            </Text>
          </View>
        </View>
      </GroupedCard>

      {inCycle.length > 0 ? (
        <GroupedCard className="mt-3">
          {inCycle.map((shift, index) => {
            const extras: string[] = [];
            if ((shift.break_minutes ?? 0) > 0) extras.push(`${shift.break_minutes}m break`);
            if (shift.left_early) {
              const earlyMinutes = shift.left_early_minutes ?? 0;
              extras.push(earlyMinutes > 0 ? `left ${earlyMinutes}m early` : "left early");
            }
            return (
              <Pressable
                key={shift.id}
                onPress={() => onEditShift(shift)}
                accessibilityRole="button"
                accessibilityLabel={`Edit shift at ${job.name} on ${shift.work_date}`}
                className={cn(
                  "flex-row items-center px-4 py-3 active:bg-surface-secondary",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="flex-1 pr-2">
                  <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
                    {formatShortDate(shift.work_date, todayIso)}
                  </Text>
                  <Text
                    className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                    numberOfLines={1}
                  >
                    {[`${formatHours(getShiftPaidHours(shift))} paid`, ...extras, shift.notes]
                      .filter((part): part is string => Boolean(part))
                      .join(" · ")}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={keepwellTokens.colors.textSecondary}
                />
              </Pressable>
            );
          })}
        </GroupedCard>
      ) : (
        <GroupedCard className="mt-3">
          <View className="px-4 py-3.5">
            <Text className="font-inter-medium text-sm text-text-primary">
              No shifts in this pay cycle
            </Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              {isCurrentCycle
                ? "Tap Log shift to record days or hours worked — they power your income estimate in Budget → ExIn."
                : "Use the arrows to check older pay cycles, or come back to the current one."}
            </Text>
          </View>
        </GroupedCard>
      )}
    </View>
  );
}
