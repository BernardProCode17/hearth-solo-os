import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StatusDot } from "@/components/ui";
import { hearthTokens } from "@/theme/tokens";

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
  const hasLow = lowCount > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open Supplies"
      className="flex-row items-center rounded-2xl border border-border bg-surface px-4 py-3 active:bg-surface-secondary"
    >
      <StatusDot tone={hasLow ? "amber" : "sage"} size={8} />
      <View className="ml-3 flex-1">
        <Text className="font-inter-medium text-sm text-text-primary">
          {hasLow
            ? `${lowCount} ${lowCount === 1 ? "supply" : "supplies"} need restock`
            : "Supplies look stocked"}
        </Text>
        <Text
          className="mt-0.5 font-inter-regular text-xs text-text-secondary"
          numberOfLines={1}
        >
          {hasLow && lowItemLabels.length > 0
            ? lowItemLabels.join(" · ")
            : "Supplies pulse · tap to open Supplies"}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={hearthTokens.colors.textSecondary} />
    </Pressable>
  );
}
