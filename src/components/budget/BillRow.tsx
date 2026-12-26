import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { getDueDateLabel } from "@/lib/taskRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { BillRecurrence, BudgetBillRow, IsoDate } from "@/types/contracts";

export type BillRowProps = {
  bill: BudgetBillRow;
  todayIso: IsoDate;
  dueDate: IsoDate | null;
  pending: boolean;
  onMarkPaid: () => void;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
};

const RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  one_time: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/**
 * Upcoming bill flat row (v1.5 UI 2): hairline-divided row inside a
 * GroupedCard — soft icon circle, title, one middot meta line
 * (`$amount · Category · Monthly · Due…`), and a sage circular check button
 * to mark paid (or a sage dot + "Paid" once paid). State stays shared with the
 * Calendar bill dots.
 */
export function BillRow({
  bill,
  todayIso,
  dueDate,
  pending,
  onMarkPaid,
  divider = false,
}: BillRowProps) {
  const overdue = dueDate !== null && dueDate < todayIso && !bill.is_paid;
  const metaParts = [
    bill.category,
    RECURRENCE_LABELS[bill.recurrence],
    dueDate ? getDueDateLabel(dueDate, todayIso) : "No due day",
  ].filter((part): part is string => Boolean(part));

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <View
        className={cn(
          "mr-3 h-8 w-8 items-center justify-center rounded-full",
          bill.is_paid ? "bg-success-soft" : "bg-warning-soft",
        )}
      >
        <Ionicons
          name="receipt-outline"
          size={15}
          color={bill.is_paid ? keepwellTokens.colors.success : keepwellTokens.colors.warning}
        />
      </View>

      <View className="flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {bill.name}
        </Text>
        <View className="mt-0.5 flex-row items-center">
          <Text style={tabularNums} className="font-inter-semibold text-xs text-text-primary">
            {formatCAD(bill.amount)}
          </Text>
          <Text
            className={cn(
              "ml-1 font-inter-regular text-[11px]",
              overdue ? "text-error" : "text-text-secondary",
            )}
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            · {metaParts.join(" · ")}
          </Text>
        </View>
      </View>

      {bill.is_paid ? (
        <View className="ml-2 flex-row items-center">
          <StatusDot tone="sage" size={7} />
          <Text className="ml-1.5 font-inter-medium text-xs text-primary">Paid</Text>
        </View>
      ) : (
        <Pressable
          onPress={onMarkPaid}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`Mark ${bill.name} paid`}
          hitSlop={8}
          className={cn(
            "ml-2 h-8 w-8 items-center justify-center rounded-full border border-border-strong bg-surface active:bg-surface-secondary",
            pending && "opacity-60",
          )}
        >
          {pending ? (
            <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
          ) : (
            <Ionicons name="checkmark" size={16} color={keepwellTokens.colors.primary} />
          )}
        </Pressable>
      )}
    </View>
  );
}
