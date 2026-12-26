import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  formatQuantity,
  getFillLevelFraction,
  getFillLevelLabel,
  getFillLevelStatus,
  getLastRestockedLabel,
  getSupplyStatus,
} from "@/lib/supplyRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { ConsumableRow, IsoDate } from "@/types/contracts";

export type SupplyRowProps = {
  item: ConsumableRow;
  todayIso: IsoDate;
  pending: boolean;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  /** Tap-to-restock (+1, stamp last_restocked_at). */
  onRestock: () => void;
  /** Consume one unit (clamped at 0). */
  onConsume: () => void;
  /** Optional edit action (opens the inventory item modal). */
  onEdit?: () => void;
};

/**
 * Supplies flat row (v1.5 UI 2): hairline-divided row inside a GroupedCard —
 * main area tap restocks +1; subtle amber/danger dot when low/out; slim
 * fill-level bar only while `track_fill_level` is on; qty + unit on the right;
 * trailing − consume and ✎ edit icon buttons.
 */
export function SupplyRow({
  item,
  todayIso,
  pending,
  divider = false,
  onRestock,
  onConsume,
  onEdit,
}: SupplyRowProps) {
  const status = getSupplyStatus(item);
  const canConsume = item.quantity > 0;
  const lastRestockedLabel = getLastRestockedLabel(item.last_restocked_at, todayIso);
  const fillStatus = getFillLevelStatus(item);
  const fillLabel = getFillLevelLabel(item);
  const fillFraction = getFillLevelFraction(item);
  const fillBarColor =
    fillStatus === "empty"
      ? keepwellTokens.colors.error
      : fillStatus === "low"
        ? keepwellTokens.colors.warning
        : keepwellTokens.colors.primary;
  const statusWord = status === "out" ? "Out" : status === "low" ? "Low" : null;
  const metaParts = [
    statusWord,
    item.category,
    `Restock at ${formatQuantity(item.restock_threshold)}`,
    lastRestockedLabel,
    fillLabel,
  ].filter((part): part is string => Boolean(part));
  const qtyTextClass =
    status === "out" ? "text-error" : status === "low" ? "text-warning" : "text-text-primary";

  return (
    <View className={cn("flex-row items-center px-4 py-3", divider && "border-t border-border")}>
      <Pressable
        onPress={onRestock}
        disabled={pending}
        accessibilityRole="button"
        accessibilityLabel={`Restock ${item.name}, add one`}
        className="flex-1 flex-row items-center active:opacity-70"
      >
        <View className="flex-1 pr-2">
          <View className="flex-row items-center">
            {status !== "ok" ? (
              <View className="mr-2">
                <StatusDot tone={status === "out" ? "danger" : "amber"} size={7} />
              </View>
            ) : null}
            <Text
              className="flex-1 font-inter-medium text-sm text-text-primary"
              numberOfLines={1}
            >
              {item.name}
            </Text>
          </View>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {metaParts.join(" · ")}
          </Text>
          {fillStatus !== "disabled" ? (
            <View className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-surface-secondary">
              <View
                className="h-1 rounded-full"
                style={{
                  width: `${Math.round(fillFraction * 100)}%`,
                  backgroundColor: fillBarColor,
                }}
              />
            </View>
          ) : null}
        </View>

        <View className="items-end">
          {pending ? (
            <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
          ) : (
            <>
              <Text
                style={tabularNums}
                className={cn("font-inter-semibold text-base", qtyTextClass)}
              >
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
      </Pressable>

      {onEdit ? (
        <Pressable
          onPress={onEdit}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.name}`}
          hitSlop={6}
          className="ml-1 h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
        >
          <Ionicons name="pencil-outline" size={15} color={keepwellTokens.colors.textSecondary} />
        </Pressable>
      ) : null}

      <Pressable
        onPress={onConsume}
        disabled={pending || !canConsume}
        accessibilityRole="button"
        accessibilityLabel={`Use one ${item.name}`}
        hitSlop={6}
        className={cn(
          "ml-0.5 h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary",
          (pending || !canConsume) && "opacity-40",
        )}
      >
        <Ionicons name="remove" size={18} color={keepwellTokens.colors.textSecondary} />
      </Pressable>
    </View>
  );
}
