import { Text, View } from "react-native";

import { Badge, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatLongDate } from "@/lib/taskRules";
import {
  formatHours,
  getPaydayCountdownLabel,
  type WorkSummary,
} from "@/lib/workRules";
import type { IsoDate } from "@/types/contracts";

export type WorkSummaryCardsProps = {
  summary: WorkSummary;
  todayIso: IsoDate;
};

function formatPaydayDate(iso: IsoDate, todayIso: IsoDate): string {
  const label = formatLongDate(iso);
  return iso.slice(0, 4) === todayIso.slice(0, 4) ? label : `${label}, ${iso.slice(0, 4)}`;
}

/**
 * Summary header for the Work screen: Next payday (soonest upcoming across
 * active jobs + per-job breakdown) and This month (total hours, gross income,
 * total deductions & taxes, estimated net take-home) across ALL active jobs.
 */
export function WorkSummaryCards({ summary, todayIso }: WorkSummaryCardsProps) {
  const { thisMonth } = summary;

  return (
    <View>
      <Card>
        <Text className="font-inter-semibold text-base text-text-primary">Next payday</Text>
        {summary.nextPayday ? (
          <>
            <Text className="mt-1 font-inter-bold text-xl text-text-primary">
              {formatPaydayDate(summary.nextPayday, todayIso)}
            </Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              {getPaydayCountdownLabel(summary.nextPayday, todayIso)} · soonest across your
              active jobs
            </Text>
          </>
        ) : (
          <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
            Add a next payday to a job to see it here.
          </Text>
        )}

        {summary.nextPaydays.length > 0 ? (
          <View className="mt-3 border-t border-border pt-2">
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
                  <Text className="font-inter-regular text-xs text-text-secondary">
                    {formatPaydayDate(entry.payday, todayIso)} ·{" "}
                    {getPaydayCountdownLabel(entry.payday, todayIso)}
                  </Text>
                </View>
                {entry.isSoonest ? <Badge label="Soonest" tone="primary" /> : null}
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Card className="mt-4">
        <Text className="font-inter-semibold text-base text-text-primary">This month</Text>
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Across {summary.activeJobCount} active {summary.activeJobCount === 1 ? "job" : "jobs"} ·
          logged shifts with your tax and deduction settings.
        </Text>

        <View className="mt-3 flex-row">
          <View className="flex-1 pr-2">
            <Text className="font-inter-medium text-xs text-text-secondary">Total hours</Text>
            <Text className="mt-1 font-inter-bold text-base text-text-primary">
              {formatHours(thisMonth.hours)}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="font-inter-medium text-xs text-text-secondary">Gross income</Text>
            <Text className="mt-1 font-inter-bold text-base text-text-primary">
              {formatCAD(thisMonth.gross)}
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row">
          <View className="flex-1 pr-2">
            <Text className="font-inter-medium text-xs text-text-secondary">
              Deductions &amp; taxes
            </Text>
            <Text className="mt-1 font-inter-bold text-base text-text-primary">
              {formatCAD(thisMonth.totalDeductions)}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="font-inter-medium text-xs text-text-secondary">
              Estimated net take-home
            </Text>
            <Text className="mt-1 font-inter-bold text-base text-primary">
              {formatCAD(thisMonth.net)}
            </Text>
          </View>
        </View>

        <View className="mt-3 rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
          <Text className="font-inter-medium text-xs text-text-secondary">
            Deductions &amp; taxes breakdown
          </Text>
          <Text className="mt-1 font-inter-medium text-xs text-text-primary">
            Income tax {formatCAD(thisMonth.incomeTax)} · % deductions{" "}
            {formatCAD(thisMonth.deductionsPct)} · Fixed {formatCAD(thisMonth.deductionsFixed)}
          </Text>
        </View>

        {summary.perJob.length > 0 ? (
          <View className="mt-3 border-t border-border pt-2">
            {summary.perJob.map((row, index) => (
              <View
                key={row.jobId}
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
                    {row.name}
                  </Text>
                  <Text className="font-inter-regular text-xs text-text-secondary">
                    {formatHours(row.hours)} · Gross {formatCAD(row.gross)} · Net{" "}
                    {formatCAD(row.net)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
    </View>
  );
}
