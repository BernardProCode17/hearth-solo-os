import { View } from "react-native";

import { EmptyState, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

export default function VaultScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Vault" backLabel="More" onBack={() => goBackOr("/more")} />
      <EmptyState
        icon="folder-open-outline"
        title="Vault"
        description="Home documents with search and add land here in [C9]."
        className="flex-1"
      />
    </View>
  );
}
