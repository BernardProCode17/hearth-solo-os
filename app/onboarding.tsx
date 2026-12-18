import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";

export default function OnboardingScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Home Setup" />
      <EmptyState
        icon="home-outline"
        title="Welcome to Hearth"
        description="The 3-step onboarding (home type, laundry, pets) lands here in [C3]."
        className="flex-1"
      />
    </View>
  );
}
