import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { GroupedCard } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import {
  buildIncomeSummary,
  getOtherIncomeCategoryLabel,
  selectRecentIncomeEntries,
} from "@/lib/incomeRules";
import { formatShortDate } from "@/lib/taskRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { IncomeEntryRow, IsoDate } from "@/types/contracts";

/** Recent income rows listed under the summary. */
const RECENT_INCOME_LIMIT = 8;

export type OtherIncomeSectionProps = {
  incomeEntries: IncomeEntryRow[];
  todayIso: IsoDate;
  onAdd: () => void;
  onEdit: (entry: IncomeEntryRow) => void;
};

/**
 * Work → Other income (v1.9.0, Batch 3): the jobless-income path for people
 * without a job who still receive money (benefits, freelance / gig, rental,
 * investment, gift, refund, other). Shows this month vs last month totals,
 * the this-month category mix, and recent entries (tap to edit).
 */
export function OtherIncomeSection({
  incomeEntries,
  todayIso,
  onAdd,
  onEdit,
}: OtherIncomeSectionProps) {
  const summary = buildIncomeSummary({ incomeEntries, todayIso });
  const recent = selectRecentIncomeEntries(incomeEntries, RECENT_INCOME_LIMIT);
  const breakdownLabel = summary.thisMonthByCategory
    .map((row) => `${row.label} ${formatCAD(row.total)}`)
    .join(" · ");

  return (
    <View className="mt-6">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-sm text-text-secondary">Other income</Text>
        <Pressable
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel="Add other income"
          className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
        >
          <Ionicons name="add" size={16} color={keepwellTokens.colors.surface} />
          <Text className="ml-1 font-inter-semibold text-sm text-white">Add income</Text>
        </Pressable>
      </View>

      <GroupedCard className="mt-3">
        <View className="px-4 py-3.5">
          <View className="flex-row">
            <View className="flex-1 pr-3">
              <Text className="font-inter-medium text-[11px] text-text-secondary">This mo</Text>
              <Text
                style={tabularNums}
                className="mt-0.5 font-inter-bold text-xl text-text-primary"
              >
                {formatCAD(summary.thisMonthTotal)}
              </Text>
              <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
                {summary.thisMonthCount} {summary.thisMonthCount === 1 ? "entry" : "entries"}
              </Text>
            </View>
            <View className="flex-1 border-l border-border pl-3">
              <Text className="font-inter-medium text-[11px] text-text-secondary">Last mo</Text>
              <Text
                style={tabularNums}
                className="mt-0.5 font-inter-bold text-xl text-text-primary"
              >
                {formatCAD(summary.lastMonthTotal)}
              </Text>
              <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
                {summary.lastMonthCount} {summary.lastMonthCount === 1 ? "entry" : "entries"}
              </Text>
            </View>
          </View>
          {breakdownLabel.length > 0 ? (
            <Text className="mt-3 font-inter-regular text-[11px] text-text-secondary">
              {breakdownLabel}
            </Text>
          ) : (
            <Text className="mt-3 font-inter-regular text-[11px] text-text-secondary">
              No job? Add benefits, freelance, or gifts you receive — it counts in Budget → ExIn.
            </Text>
          )}
        </View>
      </GroupedCard>

      {recent.length > 0 ? (
        <GroupedCard className="mt-3">
          {recent.map((entry, index) => (
            <Pressable
              key={entry.id}
              onPress={() => onEdit(entry)}
              accessibilityRole="button"
              accessibilityLabel={`Edit income ${entry.label}`}
              className={cn(
                "flex-row items-center px-4 py-3 active:bg-surface-secondary",
                index > 0 && "border-t border-border",
              )}
            >
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
                  {entry.label}
                </Text>
                <Text
                  className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                  numberOfLines={1}
                >
                  {[
                    formatShortDate(entry.received_on, todayIso),
                    getOtherIncomeCategoryLabel(entry.category),
                    entry.notes,
                  ]
                    .filter((part): part is string => Boolean(part))
                    .join(" · ")}
                </Text>
              </View>
              <Text style={tabularNums} className="font-inter-semibold text-sm text-text-primary">
                {formatCAD(entry.amount)}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={keepwellTokens.colors.textSecondary}
                style={{ marginLeft: 6 }}
              />
            </Pressable>
          ))}
        </GroupedCard>
      ) : null}
    </View>
  );
}
