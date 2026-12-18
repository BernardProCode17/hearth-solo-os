import type { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateButton } from "@/components/navigation/QuickCreateButton";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type TabIconProps = {
  focused: boolean;
  color: ColorValue | null;
  size: number;
};

function resolveIconColor(color: TabIconProps["color"]): string | OpaqueColorValue {
  if (color != null && typeof color !== "number") {
    return color;
  }
  return hearthTokens.colors.textSecondary;
}

function tabIcon(focusedName: IoniconName, unfocusedName: IoniconName) {
  return function TabIcon({ color, size, focused }: TabIconProps) {
    return (
      <Ionicons
        name={focused ? focusedName : unfocusedName}
        size={size}
        color={resolveIconColor(color)}
      />
    );
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: hearthTokens.colors.primary,
        tabBarInactiveTintColor: hearthTokens.colors.textSecondary,
        tabBarStyle: {
          backgroundColor: hearthTokens.colors.surface,
          borderTopColor: hearthTokens.colors.border,
        },
        tabBarLabelStyle: {
          fontFamily: hearthTokens.fonts.medium,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          title: "Today",
          tabBarLabel: "Today",
          tabBarIcon: tabIcon("today", "today-outline"),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: "Plan",
          tabBarLabel: "Plan",
          tabBarIcon: tabIcon("calendar", "calendar-outline"),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: "Quick Create",
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: "Quick create",
          tabBarButton: () => <QuickCreateButton />,
        }}
      />
      <Tabs.Screen
        name="budget"
        options={{
          title: "Budget",
          tabBarLabel: "Budget",
          tabBarIcon: tabIcon("wallet", "wallet-outline"),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "More",
          tabBarLabel: "More",
          tabBarIcon: tabIcon("ellipsis-horizontal-circle", "ellipsis-horizontal-circle-outline"),
        }}
      />
    </Tabs>
  );
}
