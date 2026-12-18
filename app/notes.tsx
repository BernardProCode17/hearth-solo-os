import { View } from "react-native";

import { QuickCreateHeaderButton } from "@/components/navigation/QuickCreateHeaderButton";
import { EmptyState, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

export default function NotesScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Notes"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={<QuickCreateHeaderButton />}
      />
      <EmptyState
        icon="document-text-outline"
        title="Notes"
        description="Searchable reference notes and + New land here in [C8]."
        className="flex-1"
      />
    </View>
  );
}
