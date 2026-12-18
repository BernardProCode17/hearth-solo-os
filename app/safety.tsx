import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

export default function SafetyScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Safety & ICE Card" backLabel="More" onBack={() => goBackOr("/more")} />
      <EmptyState
        icon="shield-checkmark-outline"
        title="Safety & ICE Card"
        description="Medical info, emergency contacts, pet care, entry notes, and PDF export land here in [C9]."
        className="flex-1"
      />
    </View>
  );
}
