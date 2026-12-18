import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card } from "@/components/ui";
import { formatCAD } from "@/lib/formatCAD";
import { hearthTokens } from "@/theme/tokens";
import type { BudgetBillRow, IsoDate } from "@/types/contracts";

export type NextBillSlotProps = {
  bill: BudgetBillRow | null;
  dueDate: IsoDate | null;
  dueLabel?: string | null;
  loading?: boolean;
  onPress?: () => void;
};

/**
 * Today (#2) "Next upcoming bill" card, wired in [C6] to the next unpaid bill
 * from BudgetContext (tapping opens the Budget tab).
 */
export function NextBillSlot({
  bill,
  dueDate,
  dueLabel = null,
  loading = false,
  onPress,
}: NextBillSlotProps) {
  const hasBill = bill !== null && dueDate !== null;

  return (
    <Card onPress={onPress} accessibilityLabel={onPress ? "Open Budget" : undefined}>
      <View className="flex-row items-center">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name="receipt-outline" size={20} color={hearthTokens.colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-medium text-xs text-text-secondary">Next upcoming bill</Text>
          {loading && !hasBill ? (
            <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
              Checking your bills…
            </Text>
          ) : hasBill && bill ? (
            <>
              <Text
                className="mt-0.5 font-inter-semibold text-base text-text-primary"
                numberOfLines={1}
              >
                {bill.name}
              </Text>
              <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
                {formatCAD(bill.amount)}
                {dueLabel ? ` · ${dueLabel}` : ""}
              </Text>
            </>
          ) : (
            <>
              <Text className="mt-0.5 font-inter-semibold text-base text-text-primary">
                No upcoming bills
              </Text>
              <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
                Add a bill in Budget to see it here.
              </Text>
            </>
          )}
        </View>
        {hasBill ? <Badge label="Due" tone="warning" className="ml-2" /> : null}
      </View>
    </Card>
  );
}
