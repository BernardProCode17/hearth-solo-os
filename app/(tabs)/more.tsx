import type { ComponentProps } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import { Badge, Card, ScreenHeader, type BadgeTone } from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { useDocuments } from "@/context/DocumentsContext";
import { useNotes } from "@/context/NotesContext";
import { useWork } from "@/context/WorkContext";
import { cn } from "@/lib/cn";
import { countLowStock } from "@/lib/supplyRules";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type MoreLink = {
  key: string;
  label: string;
  description: string;
  href: Href;
  icon: IoniconName;
  badge?: { label: string; tone: BadgeTone };
};

/**
 * More hub (#11): Supplies, Notes, Vault, Safety & ICE Card with live counts,
 * and the top-right Settings gear → Settings (#12).
 */
export default function MoreScreen() {
  const { consumables } = useConsumables();
  const { notes } = useNotes();
  const { documents } = useDocuments();
  const { jobs } = useWork();

  const lowSupplyCount = countLowStock(consumables);
  const activeJobCount = jobs.filter((job) => job.is_active).length;

  const links: MoreLink[] = [
    {
      key: "work",
      label: "Work & Income",
      description: "Jobs, shifts, and estimated take-home",
      href: "/work",
      icon: "briefcase-outline",
      badge:
        activeJobCount > 0
          ? { label: `${activeJobCount} active`, tone: "primary" }
          : undefined,
    },
    {
      key: "supplies",
      label: "Supplies",
      description: "Restock household consumables",
      href: "/supplies",
      icon: "cube-outline",
      badge:
        lowSupplyCount > 0 ? { label: `${lowSupplyCount} low`, tone: "warning" } : undefined,
    },
    {
      key: "notes",
      label: "Notes",
      description: "Searchable reference notes",
      href: "/notes",
      icon: "document-text-outline",
      badge: notes.length > 0 ? { label: `${notes.length}`, tone: "neutral" } : undefined,
    },
    {
      key: "vault",
      label: "Vault",
      description: "Home documents in one place",
      href: "/vault",
      icon: "folder-open-outline",
      badge:
        documents.length > 0 ? { label: `${documents.length}`, tone: "neutral" } : undefined,
    },
    {
      key: "safety",
      label: "Safety & ICE Card",
      description: "Medical info, contacts, and pet care",
      href: "/safety",
      icon: "shield-checkmark-outline",
    },
  ];

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="More" right={<SettingsGearButton />} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }}
      >
        <Card className="p-0">
          {links.map((link, index) => (
            <Pressable
              key={link.key}
              onPress={() => router.push(link.href)}
              accessibilityRole="button"
              accessibilityLabel={link.label}
              className={cn(
                "flex-row items-center px-4 py-3.5 active:bg-surface-secondary",
                index > 0 && "border-t border-border",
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
              {link.badge ? (
                <Badge label={link.badge.label} tone={link.badge.tone} className="mr-2" />
              ) : null}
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
