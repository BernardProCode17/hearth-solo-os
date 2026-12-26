import { ScrollView, View } from "react-native";

import { AboutKeepwellCard } from "@/components/more/AboutKeepwellCard";
import { ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";

/**
 * About Keepwell OS (v1.14.2): root-Stack screen reached from the
 * `More → App` card's **About Keepwell OS** row (between Feedback and Sign
 * out). Renders the full About card — brand mark, `Keepwell OS · Solo OS`,
 * `vKEEPWELL_APP_VERSION`, one-line description, **Check for updates** (OTA
 * statuses + reload prompt) and the Privacy Policy / Terms of Service rows.
 */
export default function AboutScreen() {
  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="About Keepwell OS" backLabel="More" onBack={() => goBackOr("/more")} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <AboutKeepwellCard />
      </ScrollView>
    </View>
  );
}
