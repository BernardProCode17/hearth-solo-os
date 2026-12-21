import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type { ExpenseRow, IsoDate } from "@/types/contracts";

export type ExpenseItemProps = {
  expense: ExpenseRow;
  todayIso: IsoDate;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
};

/**
 * Recent expense flat row (v1.5 UI 2): hairline-divided row inside a
 * GroupedCard — soft icon circle (receipt for bill payments), title, one
 * middot meta line (`Dec 18 · Grocery · Bill`) and a right-aligned tabular
 * amount.
 */
export function ExpenseItem({ expense, todayIso, divider = false }: ExpenseItemProps) {
  const isBillPayment = expense.bill_id !== null;
  const metaParts = [
    formatShortDate(expense.spent_on, todayIso),
    expense.category,
    isBillPayment ? "Bill" : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <View
        className={cn(
          "mr-3 h-8 w-8 items-center justify-center rounded-full",
          isBillPayment ? "bg-warning-soft" : "bg-primary-soft",
        )}
      >
        <Ionicons
          name={isBillPayment ? "receipt-outline" : "card-outline"}
          size={15}
          color={isBillPayment ? hearthTokens.colors.warning : hearthTokens.colors.primary}
        />
      </View>

      <View className="flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {expense.title}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary" numberOfLines={1}>
          {metaParts.join(" · ")}
        </Text>
      </View>

      <Text style={tabularNums} className="ml-2 font-inter-semibold text-sm text-text-primary">
        {formatCAD(expense.amount)}
      </Text>
    </View>
  );
}
