import type { ComponentProps } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Badge, Card, ScreenHeader } from "@/components/ui";
import { goBackOr } from "@/lib/navigation";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const SETTINGS_SECTIONS: { title: string; description: string; icon: IoniconName }[] = [
  {
    title: "Home Setup",
    description: "Home type, laundry, and pets — editable here in [C3]/[C10].",
    icon: "home-outline",
  },
  {
    title: "Preferences",
    description: "Quiet Hours, Default Energy, CAD currency, and Start of Week — [C10].",
    icon: "options-outline",
  },
  {
    title: "Data & Safety",
    description: "Cloud Sync and Sign Out — [C10].",
    icon: "cloud-upload-outline",
  },
];

/**
 * Settings (#12). Lives on the root Stack so the bottom tab bar stays hidden,
 * matching Profile. The "< Back" link returns to whichever screen pushed it
 * (Today or More), falling back to Today when deep-linked.
 */
export default function SettingsScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Settings" backLabel="Back" onBack={() => goBackOr("/today")} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      >
        <View className="gap-3">
          <Card
            onPress={() => router.push("/settings/profile")}
            accessibilityLabel="Open profile"
            className="flex-row items-center"
          >
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-primary-soft">
              <Ionicons name="person-outline" size={22} color={hearthTokens.colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-base text-text-primary">Profile</Text>
              <Text className="font-inter-regular text-sm text-text-secondary">
                Name, contact, address, and emergency contact
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={hearthTokens.colors.textSecondary}
            />
          </Card>

          {SETTINGS_SECTIONS.map((section) => (
            <Card key={section.title}>
              <View className="flex-row items-center">
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-surface-secondary">
                  <Ionicons name={section.icon} size={18} color={hearthTokens.colors.textSecondary} />
                </View>
                <Text className="flex-1 font-inter-semibold text-base text-text-primary">
                  {section.title}
                </Text>
                <Badge label="Soon" tone="neutral" />
              </View>
              <Text className="mt-2 font-inter-regular text-sm text-text-secondary">
                {section.description}
              </Text>
            </Card>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
