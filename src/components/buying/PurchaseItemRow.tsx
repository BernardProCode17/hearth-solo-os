import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import {
  getPlannedDateLabel,
  getPurchaseCategoryLabel,
  getPurchaseDateLabel,
  type PurchaseLineTotals,
} from "@/lib/purchaseRules";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, PurchaseItemRow as PurchaseItemRowData } from "@/types/contracts";

export type PurchaseItemRowProps = {
  item: PurchaseItemRowData;
  isHistory: boolean;
  lineTotals: PurchaseLineTotals;
  pending: boolean;
  confirmDelete: boolean;
  /** Today's ISO date for the planned-date badge ("Target today/tomorrow"). */
  todayIso?: IsoDate;
  onEdit: () => void;
  onMarkBought: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

/** One Buying / Purchase List row (Planned or History). */
export function PurchaseItemRow({
  item,
  isHistory,
  lineTotals,
  pending,
  confirmDelete,
  todayIso,
  onEdit,
  onMarkBought,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: PurchaseItemRowProps) {
  const unitPrice = isHistory
    ? (item.actual_price ?? item.estimated_price ?? 0)
    : (item.estimated_price ?? 0);
  const quantityLabel = `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`;
  const dateLabel = isHistory ? getPurchaseDateLabel(item.purchased_at) : null;
  const plannedDateLabel = isHistory ? null : getPlannedDateLabel(item.planned_date, todayIso);

  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <View className="mr-3 flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">{item.name}</Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
            <Badge label={getPurchaseCategoryLabel(item.category)} tone="neutral" />
            {plannedDateLabel ? <Badge label={plannedDateLabel} tone="warning" /> : null}
            {item.list_name ? <Badge label={item.list_name} tone="primary" /> : null}
            {item.tax_exempt ? <Badge label="Tax-exempt" tone="success" /> : null}
            {item.linked_supply_id ? <Badge label="Supply linked" tone="primary" /> : null}
            {item.linked_expense_id ? <Badge label="Expense logged" tone="primary" /> : null}
          </View>
        </View>
        <View className="items-end">
          <Text className="font-inter-bold text-base text-text-primary">
            {formatCAD(lineTotals.total)}
          </Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            {unitPrice > 0 ? `${formatCAD(unitPrice)} × ${quantityLabel}` : quantityLabel}
          </Text>
          {lineTotals.tax > 0 ? (
            <Text className="font-inter-regular text-xs text-text-secondary">
              incl. {formatCAD(lineTotals.tax)} tax
            </Text>
          ) : null}
        </View>
      </View>

      {item.store_location || dateLabel ? (
        <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1">
          {item.store_location ? (
            <Text className="font-inter-regular text-xs text-text-secondary">
              {item.store_location}
            </Text>
          ) : null}
          {dateLabel ? (
            <Text className="font-inter-medium text-xs text-text-secondary">{dateLabel}</Text>
          ) : null}
        </View>
      ) : null}

      {item.notes ? (
        <Text className="mt-1.5 font-inter-regular text-xs text-text-secondary" numberOfLines={2}>
          {item.notes}
        </Text>
      ) : null}

      {confirmDelete ? (
        <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
          <Text className="flex-1 font-inter-medium text-xs text-error">Delete this item?</Text>
          <Pressable
            onPress={onCancelDelete}
            accessibilityRole="button"
            accessibilityLabel="Keep item"
            className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
          </Pressable>
          <Pressable
            onPress={onConfirmDelete}
            accessibilityRole="button"
            accessibilityLabel="Delete item"
            className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-xs text-white">Delete</Text>
          </Pressable>
        </View>
      ) : (
        <View className="mt-3 flex-row items-center gap-2">
          {!isHistory ? (
            <>
              <Pressable
                onPress={onEdit}
                disabled={pending}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${item.name}`}
                className="h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface active:opacity-80"
              >
                <Ionicons
                  name="pencil-outline"
                  size={17}
                  color={hearthTokens.colors.textSecondary}
                />
              </Pressable>
              <Pressable
                onPress={onMarkBought}
                disabled={pending}
                accessibilityRole="button"
                accessibilityLabel={`Mark ${item.name} bought`}
                className={cn(
                  "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                  pending && "opacity-70",
                )}
              >
                {pending ? (
                  <ActivityIndicator size="small" color={hearthTokens.colors.surface} />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={hearthTokens.colors.surface}
                    />
                    <Text className="ml-1.5 font-inter-semibold text-sm text-white">
                      Mark bought
                    </Text>
                  </>
                )}
              </Pressable>
            </>
          ) : null}
          <Pressable
            onPress={onRequestDelete}
            disabled={pending}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.name}`}
            className={cn(
              "h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface active:opacity-80",
              isHistory && "ml-auto",
            )}
          >
            <Ionicons name="trash-outline" size={17} color={hearthTokens.colors.textSecondary} />
          </Pressable>
        </View>
      )}
    </Card>
  );
}
