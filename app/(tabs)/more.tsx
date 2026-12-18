import type { ComponentProps } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import { Card, ScreenHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type MoreLink = {
  label: string;
  description: string;
  href: Href;
  icon: IoniconName;
};

const MORE_LINKS: MoreLink[] = [
  {
    label: "Supplies",
    description: "Restock household consumables",
    href: "/supplies",
    icon: "cube-outline",
  },
  {
    label: "Notes",
    description: "Searchable reference notes",
    href: "/notes",
    icon: "document-text-outline",
  },
  {
    label: "Vault",
    description: "Home documents in one place",
    href: "/vault",
    icon: "folder-open-outline",
  },
  {
    label: "Safety & ICE Card",
    description: "Medical info, contacts, and pet care",
    href: "/safety",
    icon: "shield-checkmark-outline",
  },
];

export default function MoreScreen() {
  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="More" right={<SettingsGearButton />} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      >
        <Card className="p-0">
          {MORE_LINKS.map((link, index) => (
            <Pressable
              key={link.label}
              onPress={() => router.push(link.href)}
              accessibilityRole="button"
              accessibilityLabel={link.label}
              className={cn(
                "flex-row items-center px-4 py-3.5 active:bg-surface-secondary",
                index > 0 && "border-t border-border"
              )}
            >
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
                <Ionicons name={link.icon} size={20} color={hearthTokens.colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-base text-text-primary">
                  {link.label}
                </Text>
                <Text className="font-inter-regular text-sm text-text-secondary">
                  {link.description}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={hearthTokens.colors.textSecondary}
              />
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
