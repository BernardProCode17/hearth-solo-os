import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatQuantity, getLastRestockedLabel, getSupplyStatus } from "@/lib/supplyRules";
import {
  getFillLevelFraction,
  getFillLevelLabel,
  getFillLevelStatus,
} from "@/lib/supplyRules";
import { hearthTokens } from "@/theme/tokens";
import type { ConsumableRow, IsoDate } from "@/types/contracts";

export type SupplyRowProps = {
  item: ConsumableRow;
  todayIso: IsoDate;
  pending: boolean;
  /** Tap-to-restock (+1, stamp last_restocked_at). */
  onRestock: () => void;
  /** Consume one unit (clamped at 0). */
  onConsume: () => void;
  /** Optional edit action (opens the inventory item modal). */
  onEdit?: () => void;
};

const QTY_BOX_CLASS: Record<"out" | "low" | "ok", string> = {
  out: "bg-error-soft",
  low: "bg-warning-soft",
  ok: "bg-primary-soft",
};

const QTY_TEXT_CLASS: Record<"out" | "low" | "ok", string> = {
  out: "text-error",
  low: "text-warning",
  ok: "text-primary",
};

/**
 * Supplies row (#4): main area tap restocks +1; trailing minus consumes one.
 * Shows quantity/unit, low/out badge, restock threshold, and last restocked.
 * Items with `track_fill_level` on also show a fill bar + percent and a
 * low-level cue only when the fill is at 25% or less (v1.3.1).
 */
export function SupplyRow({ item, todayIso, pending, onRestock, onConsume, onEdit }: SupplyRowProps) {
  const status = getSupplyStatus(item);
  const canConsume = item.quantity > 0;
  const lastRestockedLabel = getLastRestockedLabel(item.last_restocked_at, todayIso);
  const fillStatus = getFillLevelStatus(item);
  const fillLabel = getFillLevelLabel(item);
  const fillFraction = getFillLevelFraction(item);
  const fillBarColor =
    fillStatus === "empty"
      ? hearthTokens.colors.error
      : fillStatus === "low"
        ? hearthTokens.colors.warning
        : hearthTokens.colors.primary;

  return (
    <View className="flex-row items-center rounded-2xl border border-border bg-surface p-3">
      <Pressable
        onPress={onRestock}
        disabled={pending}
        accessibilityRole="button"
        accessibilityLabel={`Restock ${item.name}, add one`}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View
          className={cn(
            "mr-3 h-12 w-14 items-center justify-center rounded-xl",
            QTY_BOX_CLASS[status],
          )}
        >
          {pending ? (
            <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
          ) : (
            <>
              <Text className={cn("font-inter-bold text-base", QTY_TEXT_CLASS[status])}>
                {formatQuantity(item.quantity)}
              </Text>
              {item.unit ? (
                <Text
                  className="font-inter-regular text-[10px] text-text-secondary"
                  numberOfLines={1}
                >
                  {item.unit}
                </Text>
              ) : null}
            </>
          )}
        </View>

        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary" numberOfLines={1}>
            {item.name}
          </Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
            {status === "out" ? <Badge label="Out" tone="error" /> : null}
            {status === "low" ? <Badge label="Low" tone="warning" /> : null}
            {fillStatus === "empty" ? <Badge label="Fill empty" tone="error" /> : null}
            {fillStatus === "low" ? <Badge label="Low fill" tone="warning" /> : null}
            {item.category ? (
              <Text className="font-inter-regular text-xs text-text-secondary">
                {item.category}
              </Text>
            ) : null}
            <Text className="font-inter-regular text-xs text-text-secondary">
              Restock at {formatQuantity(item.restock_threshold)}
            </Text>
            <Text className="font-inter-regular text-xs text-text-secondary">
              {lastRestockedLabel}
            </Text>
          </View>
          {fillStatus !== "disabled" ? (
            <View className="mt-2">
              <View className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary">
                <View
                  className="h-1.5 rounded-full"
                  style={{
                    width: `${Math.round(fillFraction * 100)}%`,
                    backgroundColor: fillBarColor,
                  }}
                />
              </View>
              <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                {fillLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {onEdit ? (
        <Pressable
          onPress={onEdit}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.name}`}
          hitSlop={6}
          className="ml-2 h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
        >
          <Ionicons name="pencil-outline" size={16} color={hearthTokens.colors.textSecondary} />
        </Pressable>
      ) : null}

      <Pressable
        onPress={onConsume}
        disabled={pending || !canConsume}
        accessibilityRole="button"
        accessibilityLabel={`Use one ${item.name}`}
        hitSlop={6}
        className={cn(
          "ml-2 h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80",
          (pending || !canConsume) && "opacity-40",
        )}
      >
        <Ionicons name="remove" size={18} color={hearthTokens.colors.textSecondary} />
      </Pressable>
    </View>
  );
}
