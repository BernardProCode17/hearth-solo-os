import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";

export default function PlanScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Plan" />
      <EmptyState
        icon="calendar-outline"
        title="Tasks and calendar"
        description="Planned tasks, upcoming items, and the monthly calendar view land here in [C5]."
        className="flex-1"
      />
    </View>
  );
}
