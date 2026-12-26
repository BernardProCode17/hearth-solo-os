import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import {
  getPlannedDateLabel,
  getPurchaseCategoryLabel,
  getPurchaseDateLabel,
  type PurchaseLineTotals,
} from "@/lib/purchaseRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { IsoDate, PurchaseItemRow as PurchaseItemRowData } from "@/types/contracts";

export type PurchaseItemRowProps = {
  item: PurchaseItemRowData;
  isHistory: boolean;
  lineTotals: PurchaseLineTotals;
  pending: boolean;
  /** Today's ISO date for the planned-date label ("Target today/tomorrow"). */
  todayIso?: IsoDate;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  /** Tap on the row — opens the edit modal (delete lives there too). */
  onEdit: () => void;
  /** Circular check button (planned rows only) — opens the Mark Bought sheet. */
  onMarkBought: () => void;
};

/**
 * One Buying / Purchase List row (v1.5 UI 2): sleek flat row inside a
 * GroupedCard — circular check button on the left (planned: opens Mark Bought;
 * history: static sage check), title + single-line middot meta
 * (`Best Buy · Household · Dec 25`), and a right-aligned tabular total with a
 * compact `unit × qty` micro line. Tap the row to edit or delete.
 */
export function PurchaseItemRow({
  item,
  isHistory,
  lineTotals,
  pending,
  todayIso,
  divider = false,
  onEdit,
  onMarkBought,
}: PurchaseItemRowProps) {
  const unitPrice = isHistory
    ? (item.actual_price ?? item.estimated_price ?? 0)
    : (item.estimated_price ?? 0);
  const quantityLabel = `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`;
  const dateLabel = isHistory
    ? getPurchaseDateLabel(item.purchased_at)
    : getPlannedDateLabel(item.planned_date, todayIso);
  const metaParts = [
    item.store_location,
    getPurchaseCategoryLabel(item.category),
    dateLabel,
    item.tax_exempt ? "Tax-exempt" : null,
  ].filter((part): part is string => Boolean(part));
  const secondaryLabel =
    unitPrice > 0 ? `${formatCAD(unitPrice)} × ${quantityLabel}` : quantityLabel;

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      {isHistory ? (
        <View className="mr-3 h-7 w-7 items-center justify-center rounded-full bg-success-soft">
          <Ionicons name="checkmark" size={14} color={keepwellTokens.colors.success} />
        </View>
      ) : (
        <Pressable
          onPress={onMarkBought}
          disabled={pending}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Mark ${item.name} bought`}
          className={cn(
            "mr-3 h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-border-strong bg-surface active:bg-primary-soft",
            pending && "opacity-60",
          )}
        >
          {pending ? (
            <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
          ) : (
            <Ionicons name="checkmark" size={14} color={keepwellTokens.colors.primary} />
          )}
        </Pressable>
      )}

      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${item.name}`}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {item.name}
          </Text>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {metaParts.join(" · ")}
          </Text>
        </View>
        <View className="items-end">
          <Text style={tabularNums} className="font-inter-semibold text-sm text-text-primary">
            {formatCAD(lineTotals.total)}
          </Text>
          <Text
            style={tabularNums}
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {secondaryLabel}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
