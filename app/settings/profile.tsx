import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

/**
 * Profile sub-page (#13). Lives on the root Stack (tab bar hidden) and its
 * "< Settings" back link returns to Settings.
 */
export default function ProfileScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Profile" backLabel="Settings" onBack={() => goBackOr("/settings")} />
      <EmptyState
        icon="person-circle-outline"
        title="Your profile"
        description="Photo, name, email, phone, address, emergency default contact, and Save Changes land here in [C10]."
        className="flex-1"
      />
    </View>
  );
}
