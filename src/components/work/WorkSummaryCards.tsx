import { Text, View } from "react-native";

import { Card, StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatLongDate } from "@/lib/taskRules";
import { formatHours, getPaydayCountdownLabel, type WorkSummary } from "@/lib/workRules";
import { tabularNums } from "@/theme/tokens";
import type { IsoDate } from "@/types/contracts";

export type WorkSummaryCardsProps = {
  summary: WorkSummary;
  todayIso: IsoDate;
};

function formatPaydayDate(iso: IsoDate, todayIso: IsoDate): string {
  const label = formatLongDate(iso);
  return iso.slice(0, 4) === todayIso.slice(0, 4) ? label : `${label}, ${iso.slice(0, 4)}`;
}

function MonthCell({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <View className="flex-1 px-4 py-3">
      <Text className="font-inter-medium text-[11px] text-text-secondary">{label}</Text>
      <Text
        style={tabularNums}
        className={cn(
          "mt-0.5 font-inter-semibold text-base",
          emphasis ? "text-primary" : "text-text-primary",
        )}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * Summary header for the Work screen (v1.5 UI 2): calm hero Next payday card
 * (soonest across active jobs + flat per-job rows) and a clean 2×2 monthly
 * grid — Hours, Gross, Deductions, Net (sage) — with flat per-job rows.
 * Values come from the same pure Work summary math (no changes).
 */
export function WorkSummaryCards({ summary, todayIso }: WorkSummaryCardsProps) {
  const { thisMonth } = summary;

  return (
    <View>
      <Card>
        <Text className="font-inter-medium text-xs text-text-secondary">Next payday</Text>
        {summary.nextPayday ? (
          <>
            <Text className="mt-1 font-inter-bold text-2xl text-text-primary">
              {formatPaydayDate(summary.nextPayday, todayIso)}
            </Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              {getPaydayCountdownLabel(summary.nextPayday, todayIso)} · soonest across your active
              jobs
            </Text>
          </>
        ) : (
          <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
            Add a next payday to a job to see it here.
          </Text>
        )}

        {summary.nextPaydays.length > 0 ? (
          <View className="mt-3 border-t border-border">
            {summary.nextPaydays.map((entry, index) => (
              <View
                key={entry.jobId}
                className={cn(
                  "flex-row items-center justify-between py-2",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="flex-1 pr-2">
                  <Text
                    className="font-inter-medium text-sm text-text-primary"
                    numberOfLines={1}
                  >
                    {entry.name}
                  </Text>
                  <Text className="font-inter-regular text-[11px] text-text-secondary">
                    {formatPaydayDate(entry.payday, todayIso)} ·{" "}
                    {getPaydayCountdownLabel(entry.payday, todayIso)}
                  </Text>
                </View>
                {entry.isSoonest ? (
                  <View className="flex-row items-center">
                    <StatusDot tone="sage" size={7} />
                    <Text className="ml-1.5 font-inter-medium text-[11px] text-primary">
                      Soonest
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <View className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface">
        <View className="px-4 pb-2 pt-3">
          <Text className="font-inter-medium text-xs text-text-secondary">This month</Text>
          <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
            Across {summary.activeJobCount} active {summary.activeJobCount === 1 ? "job" : "jobs"} ·
            logged shifts with your tax and deduction settings.
          </Text>
        </View>

        <View className="flex-row border-t border-border">
          <MonthCell label="Hours" value={formatHours(thisMonth.hours)} />
          <View className="border-l border-border" />
          <MonthCell label="Gross" value={formatCAD(thisMonth.gross)} />
        </View>
        <View className="flex-row border-t border-border">
          <MonthCell label="Deductions" value={formatCAD(thisMonth.totalDeductions)} />
          <View className="border-l border-border" />
          <MonthCell label="Net" value={formatCAD(thisMonth.net)} emphasis />
        </View>

        <Text
          style={tabularNums}
          className="border-t border-border px-4 py-2 font-inter-regular text-[11px] text-text-secondary"
        >
          Income tax {formatCAD(thisMonth.incomeTax)} · % deductions{" "}
          {formatCAD(thisMonth.deductionsPct)} · Fixed {formatCAD(thisMonth.deductionsFixed)}
        </Text>

        {summary.perJob.length > 0 ? (
          <View className="border-t border-border">
            {summary.perJob.map((row, index) => (
              <View
                key={row.jobId}
                className={cn(
                  "flex-row items-center justify-between px-4 py-2",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="flex-1 pr-2">
                  <Text
                    className="font-inter-medium text-sm text-text-primary"
                    numberOfLines={1}
                  >
                    {row.name}
                  </Text>
                  <Text
                    style={tabularNums}
                    className="font-inter-regular text-[11px] text-text-secondary"
                  >
                    {formatHours(row.hours)} · Gross {formatCAD(row.gross)} · Net{" "}
                    {formatCAD(row.net)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
