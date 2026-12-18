import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const QUICK_ACTIONS: { label: string; icon: IoniconName }[] = [
  { label: "New Task", icon: "create-outline" },
  { label: "New Event", icon: "calendar-outline" },
  { label: "New Expense/Bill", icon: "receipt-outline" },
  { label: "New Note", icon: "document-text-outline" },
  { label: "Add Supply/Document", icon: "add-circle-outline" },
];

/**
 * Placeholder Quick Create bottom sheet triggered by the center + tab button.
 * Real action wiring arrives in [C7].
 */
export default function QuickCreateModal() {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 bg-surface px-4"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-inter-bold text-xl text-text-primary">Quick Create</Text>
          <Text className="font-inter-regular text-sm text-text-secondary">
            Placeholder sheet — actions arrive in [C7]
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close quick create"
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
        >
          <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
        </Pressable>
      </View>
      <Card className="mt-4 p-0">
        {QUICK_ACTIONS.map((action, index) => (
          <View
            key={action.label}
            className={cn(
              "flex-row items-center px-4 py-3.5",
              index > 0 && "border-t border-border"
            )}
          >
            <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Ionicons name={action.icon} size={18} color={hearthTokens.colors.primary} />
            </View>
            <Text className="flex-1 font-inter-medium text-base text-text-primary">
              {action.label}
            </Text>
            <Badge label="Soon" tone="neutral" />
          </View>
        ))}
      </Card>
    </View>
  );
}
