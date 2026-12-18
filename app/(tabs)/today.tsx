import { View } from "react-native";

import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import { EmptyState, ScreenHeader } from "@/components/ui";

export default function TodayScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Today" right={<SettingsGearButton />} />
      <EmptyState
        icon="today-outline"
        title="Your day at a glance"
        description="Daily tasks, the energy filter, and your next upcoming bill land here in [C4]."
        className="flex-1"
      />
    </View>
  );
}
