import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusDot } from "@/components/ui";
import { useI18n } from "@/context/LanguageContext";
import { keepwellTokens } from "@/theme/tokens";

export type SuppliesPulseCardProps = {
  lowCount: number;
  /** Short labels for the top low items, e.g. "Dish soap · 0". */
  lowItemLabels: string[];
  onPress: () => void;
};

/**
 * Today "Supplies Pulse" card (v1.5 UI): compact row showing the low-supply
 * count + top low items with a chevron to Supplies. Calm sage state when
 * everything is stocked.
 */
export function SuppliesPulseCard({ lowCount, lowItemLabels, onPress }: SuppliesPulseCardProps) {
  const { t } = useI18n();
  const hasLow = lowCount > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("today.openSuppliesA11y")}
      className="flex-row items-center rounded-2xl border border-border bg-surface px-4 py-3 active:bg-surface-secondary"
    >
      <StatusDot tone={hasLow ? "amber" : "sage"} size={8} />
      <View className="ml-3 flex-1">
        <Text className="font-inter-medium text-sm text-text-primary">
          {hasLow
            ? lowCount === 1
              ? t("today.suppliesOne")
              : t("today.suppliesMany", { count: lowCount })
            : t("today.suppliesStocked")}
        </Text>
        <Text
          className="mt-0.5 font-inter-regular text-xs text-text-secondary"
          numberOfLines={1}
        >
          {hasLow && lowItemLabels.length > 0
            ? lowItemLabels.join(" · ")
            : t("today.suppliesHint")}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={keepwellTokens.colors.textSecondary} />
    </Pressable>
  );
}
