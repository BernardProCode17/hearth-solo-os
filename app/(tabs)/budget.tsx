import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";

export default function BudgetScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Budget" />
      <EmptyState
        icon="wallet-outline"
        title="Budget in CAD"
        description="Income, spent, remaining, upcoming bills, and recent expenses land here in [C6]."
        className="flex-1"
      />
    </View>
  );
}
