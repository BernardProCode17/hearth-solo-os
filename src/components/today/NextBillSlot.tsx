import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card } from "@/components/ui";
import { hearthTokens } from "@/theme/tokens";

/**
 * Reserved slot on Today (#2) for the "Next upcoming bill" card.
 * The Budget data wiring lands in [C6]; keep this component's API stable.
 */
export function NextBillSlot() {
  return (
    <Card>
      <View className="flex-row items-center">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name="receipt-outline" size={20} color={hearthTokens.colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">
            Next upcoming bill
          </Text>
          <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
            Your nearest bill and due date will show up here once Budget is connected.
          </Text>
        </View>
        <Badge label="Soon" tone="neutral" className="ml-2" />
      </View>
    </Card>
  );
}
