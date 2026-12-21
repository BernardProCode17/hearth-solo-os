import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { getDueDateLabel } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { BillRecurrence, BudgetBillRow, IsoDate } from "@/types/contracts";

export type BillRowProps = {
  bill: BudgetBillRow;
  todayIso: IsoDate;
  dueDate: IsoDate | null;
  pending: boolean;
  onMarkPaid: () => void;
};

const RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  one_time: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/**
 * Upcoming bill row: Mark Paid button while unpaid, green `✓ Paid` badge once
 * paid (state shared with Today's next-bill slot and Calendar bill dots).
 */
export function BillRow({ bill, todayIso, dueDate, pending, onMarkPaid }: BillRowProps) {
  return (
    <View className="flex-row items-start rounded-2xl border border-border bg-surface p-4">
      <View
        className={cn(
          "mr-3 h-10 w-10 items-center justify-center rounded-xl",
          bill.is_paid ? "bg-success-soft" : "bg-warning-soft",
        )}
      >
        <Ionicons
          name="receipt-outline"
          size={18}
          color={bill.is_paid ? hearthTokens.colors.success : hearthTokens.colors.warning}
        />
      </View>

      <View className="flex-1">
        <Text className="font-inter-semibold text-base text-text-primary">{bill.name}</Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          <Text className="font-inter-semibold text-sm text-text-primary">
            {formatCAD(bill.amount)}
          </Text>
          {bill.category ? (
            <Text className="font-inter-regular text-xs text-text-secondary">· {bill.category}</Text>
          ) : null}
          <Text className="font-inter-regular text-xs text-text-secondary">
            · {RECURRENCE_LABELS[bill.recurrence]}
          </Text>
          <Text
            className={cn(
              "font-inter-regular text-xs",
              dueDate && dueDate < todayIso && !bill.is_paid
                ? "text-error"
                : "text-text-secondary",
            )}
          >
            · {dueDate ? getDueDateLabel(dueDate, todayIso) : "No due day"}
          </Text>
        </View>
      </View>

      {bill.is_paid ? (
        <Badge label="✓ Paid" tone="success" className="ml-2" />
      ) : (
        <Pressable
          onPress={onMarkPaid}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`Mark ${bill.name} paid`}
          className={cn(
            "ml-2 flex-row items-center rounded-xl border border-primary bg-primary-soft px-3 py-2 active:opacity-80",
            pending && "opacity-60",
          )}
        >
          {pending ? (
            <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
          ) : (
            <Text className="font-inter-semibold text-xs text-primary">Mark Paid</Text>
          )}
        </Pressable>
      )}
    </View>
  );
}
