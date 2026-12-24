import type { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";
import { View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateButton } from "@/components/navigation/QuickCreateButton";
import { EmptyState } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useThemeColors } from "@/context/ThemeContext";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type TabIconProps = {
  focused: boolean;
  color: ColorValue | null;
  size: number;
};

function resolveIconColor(
  color: TabIconProps["color"],
  fallback: string,
): string | OpaqueColorValue {
  if (color != null && typeof color !== "number") {
    return color;
  }
  return fallback;
}

function tabIcon(focusedName: IoniconName, unfocusedName: IoniconName) {
  return function TabIcon({ color, size, focused }: TabIconProps) {
    const colors = useThemeColors();
    return (
      <Ionicons
        name={focused ? focusedName : unfocusedName}
        size={size}
        color={resolveIconColor(color, colors.textSecondary)}
      />
    );
  };
}

export default function TabsLayout() {
  const { status, errorMessage, refresh } = useOnboarding();
  const { pendingConfirmationEmail } = useAuth();
  const colors = useThemeColors();

  if (status === "loading") {
    return <View className="flex-1 bg-surface-secondary" />;
  }

  if (status === "error") {
    return (
      <View className="flex-1 items-center justify-center bg-surface-secondary px-6">
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn't check your home setup"
          description={
            errorMessage ??
            "We couldn't reach your Hearth account. Check your connection and try again."
          }
          actionLabel="Try again"
          onAction={refresh}
        />
      </View>
    );
  }

  if (status === "incomplete") {
    return <Redirect href="/onboarding" />;
  }

  // Signed-out sessions are bounced to sign-in outside dev; `__DEV__` keeps the
  // guest onboarding preview able to land on Today after finishing the wizard,
  // and a pending email confirmation keeps the unconfirmed preview reachable
  // (read-only: RLS denies writes without a session — v1.6.1).
  if (status === "signed-out" && !__DEV__ && !pendingConfirmationEmail) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: hearthTokens.fonts.medium,
          fontSize: 11,
          letterSpacing: 0.2,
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
