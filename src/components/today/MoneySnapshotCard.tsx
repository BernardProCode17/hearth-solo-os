import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useI18n } from "@/context/LanguageContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

export type MoneySnapshotCardProps = {
  currentFunds: number;
  projectedLeftover: number;
  /** e.g. "Dec 26 · In 6 days" — null when no active job has a payday. */
  nextPaydayLabel: string | null;
  onPressFunds: () => void;
  onPressPayday: () => void;
};

/**
 * Today "Money Snapshot" card (v1.5 UI): hero tabular Current Funds figure +
 * a compact line with Projected Leftover and Next Payday. Values come from the
 * same pure Fund math as Budget (no math changes); taps open Budget / Work.
 */
export function MoneySnapshotCard({
  currentFunds,
  projectedLeftover,
  nextPaydayLabel,
  onPressFunds,
  onPressPayday,
}: MoneySnapshotCardProps) {
  const { t } = useI18n();
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-surface">
      <Pressable
        onPress={onPressFunds}
        accessibilityRole="button"
        accessibilityLabel={t("today.openBudgetA11y")}
        className="p-4 active:bg-surface-secondary"
      >
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-medium text-xs text-text-secondary">
            {t("today.currentFunds")}
          </Text>
          <Ionicons name="wallet-outline" size={16} color={keepwellTokens.colors.primary} />
        </View>
        <Text style={tabularNums} className="mt-1 font-inter-bold text-3xl text-text-primary">
          {formatCAD(currentFunds)}
        </Text>
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="font-inter-medium text-xs text-text-secondary">
            {t("today.projectedLeftover")}
          </Text>
          <Text
            style={tabularNums}
            className={cn(
              "font-inter-semibold text-sm",
              projectedLeftover < 0 ? "text-error" : "text-text-primary",
            )}
          >
            {formatCAD(projectedLeftover)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onPressPayday}
        accessibilityRole="button"
        accessibilityLabel={t("today.openWorkA11y")}
        className="flex-row items-center justify-between border-t border-border px-4 py-3 active:bg-surface-secondary"
      >
        <Text className="font-inter-medium text-xs text-text-secondary">
          {t("today.nextPayday")}
        </Text>
        <View className="flex-row items-center">
          <Text style={tabularNums} className="font-inter-semibold text-sm text-text-primary">
            {nextPaydayLabel ?? t("common.notSet")}
          </Text>
          <View className="ml-1">
            <Ionicons
              name="chevron-forward"
              size={15}
              color={keepwellTokens.colors.textSecondary}
            />
          </View>
        </View>
      </Pressable>
    </View>
  );
}
