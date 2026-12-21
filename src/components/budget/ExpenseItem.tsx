import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { ExpenseRow, IsoDate } from "@/types/contracts";

export type ExpenseItemProps = {
  expense: ExpenseRow;
  todayIso: IsoDate;
};

/** Recent expense row; bill payments show a receipt icon + "Bill" badge. */
export function ExpenseItem({ expense, todayIso }: ExpenseItemProps) {
  const isBillPayment = expense.bill_id !== null;

  return (
    <View className="flex-row items-center rounded-2xl border border-border bg-surface p-4">
      <View
        className={cn(
          "mr-3 h-10 w-10 items-center justify-center rounded-xl",
          isBillPayment ? "bg-warning-soft" : "bg-primary-soft",
        )}
      >
        <Ionicons
          name={isBillPayment ? "receipt-outline" : "card-outline"}
          size={18}
          color={isBillPayment ? hearthTokens.colors.warning : hearthTokens.colors.primary}
        />
      </View>

      <View className="flex-1">
        <Text
          className="font-inter-semibold text-base text-text-primary"
          numberOfLines={1}
        >
          {expense.title}
        </Text>
        <View className="mt-1 flex-row flex-wrap items-center gap-2">
          <Text className="font-inter-regular text-xs text-text-secondary">
            {formatShortDate(expense.spent_on, todayIso)}
          </Text>
          {expense.category ? (
            <Text className="font-inter-regular text-xs text-text-secondary">
              · {expense.category}
            </Text>
          ) : null}
          {isBillPayment ? <Badge label="Bill" tone="warning" /> : null}
        </View>
      </View>

      <Text className="ml-2 font-inter-semibold text-base text-text-primary">
        {formatCAD(expense.amount)}
      </Text>
    </View>
  );
}
