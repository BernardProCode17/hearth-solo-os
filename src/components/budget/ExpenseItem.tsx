import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useI18n } from "@/context/LanguageContext";
import { isPlannedExpense } from "@/lib/budgetRules";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { formatShortDate } from "@/lib/taskRules";
import {
  formatTaxRatePercent,
  getEffectiveTaxInfo,
  splitTaxInclusiveAmount,
  type TaxSettings,
} from "@/lib/taxPresets";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { ExpenseRow, IsoDate } from "@/types/contracts";

export type ExpenseItemProps = {
  expense: ExpenseRow;
  todayIso: IsoDate;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  /** v1.11.0: tax settings — tax-inclusive rows show the included tax portion. */
  taxSettings?: TaxSettings | null;
  /** v1.9.0: tap the row to open the Edit expense modal. */
  onPress?: () => void;
  /** v1.8.0: mark a PLANNED expense as purchased (deducts Current Funds once). */
  onMarkPurchased?: () => void;
  pending?: boolean;
};

/**
 * Expense history flat row (v1.5 UI 2 + v1.9.0): hairline-divided row inside a
 * GroupedCard — soft icon circle (receipt for bill payments), title, one
 * middot meta line (`Dec 18 · Grocery · Bill`) and a right-aligned tabular
 * amount. v1.8.0: planned expenses get a Planned tag + "Mark purchased".
 * v1.9.0: the left block is pressable to edit (never nested around the
 * "Mark purchased" button).
 */
export function ExpenseItem({
  expense,
  todayIso,
  divider = false,
  taxSettings = null,
  onPress,
  onMarkPurchased,
  pending = false,
}: ExpenseItemProps) {
  const { t } = useI18n();
  const isBillPayment = expense.bill_id !== null;
  const planned = isPlannedExpense(expense);
  // v1.11.0: tax-inclusive prices — extract the included tax portion
  // (tax = total - total / (1 + rate)); the row total itself never changes.
  const taxInfo = taxSettings ? getEffectiveTaxInfo(taxSettings) : null;
  const includedSplit =
    taxInfo && taxInfo.taxInclusive && taxInfo.rate > 0 && expense.amount > 0
      ? splitTaxInclusiveAmount(expense.amount, taxInfo.rate)
      : null;
  const includedTaxLine =
    includedSplit && taxInfo
      ? t("tax.includedShort", {
          tax: formatCAD(includedSplit.tax),
          rate: formatTaxRatePercent(taxInfo.rate).replace("%", ""),
        })
      : null;
  const metaParts = [
    formatShortDate(expense.spent_on, todayIso),
    expense.category,
    isBillPayment ? "Bill" : null,
    planned ? "Planned" : null,
  ].filter((part): part is string => Boolean(part));
  const tone = planned || isBillPayment ? "warning" : "primary";

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={onPress ? `Edit expense ${expense.title}` : undefined}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View
          className={cn(
            "mr-3 h-8 w-8 items-center justify-center rounded-full",
            tone === "warning" ? "bg-warning-soft" : "bg-primary-soft",
          )}
        >
          <Ionicons
            name={planned ? "time-outline" : isBillPayment ? "receipt-outline" : "card-outline"}
            size={15}
            color={tone === "warning" ? keepwellTokens.colors.warning : keepwellTokens.colors.primary}
          />
        </View>

        <View className="flex-1">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {expense.title}
          </Text>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {metaParts.join(" · ")}
          </Text>
          {includedTaxLine ? (
            <Text
              className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
              numberOfLines={1}
            >
              {includedTaxLine}
            </Text>
          ) : null}
        </View>
      </Pressable>

      <View className="ml-2 items-end">
        <Text
          style={tabularNums}
          className={cn(
            "font-inter-semibold text-sm",
            planned ? "text-warning" : "text-text-primary",
          )}
        >
          {formatCAD(expense.amount)}
        </Text>
        {planned && onMarkPurchased ? (
          <Pressable
            onPress={onMarkPurchased}
            disabled={pending}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${expense.title} purchased`}
            hitSlop={6}
            className="mt-1 py-0.5 active:opacity-70"
          >
            {pending ? (
              <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
            ) : (
              <Text className="font-inter-semibold text-[11px] text-primary">
                Mark purchased
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

