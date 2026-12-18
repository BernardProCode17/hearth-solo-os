import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

export default function SuppliesScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Supplies" backLabel="More" onBack={() => goBackOr("/more")} />
      <EmptyState
        icon="cube-outline"
        title="Supplies"
        description="Tap-to-restock consumables and restock thresholds land here in [C8]."
        className="flex-1"
      />
    </View>
  );
}
