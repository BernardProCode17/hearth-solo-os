import type { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";
import { View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateButton } from "@/components/navigation/QuickCreateButton";
import { EmptyState } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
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
  const { t } = useI18n();
  const colors = useThemeColors();

  if (status === "loading") {
    return <View className="flex-1 bg-surface-secondary" />;
  }

  if (status === "error") {
    return (
      <View className="flex-1 items-center justify-center bg-surface-secondary px-6">
        <EmptyState
          icon="cloud-offline-outline"
          title={t("shell.checkErrorTitle")}
          description={errorMessage ?? t("shell.checkErrorDescription")}
          actionLabel={t("common.tryAgain")}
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
          title: t("tabs.today"),
          tabBarLabel: t("tabs.today"),
          tabBarIcon: tabIcon("today", "today-outline"),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: t("tabs.plan"),
          tabBarLabel: t("tabs.plan"),
          tabBarIcon: tabIcon("calendar", "calendar-outline"),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: t("tabs.quickCreate"),
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: t("tabs.quickCreateA11y"),
          tabBarButton: () => <QuickCreateButton />,
        }}
      />
      <Tabs.Screen
        name="budget"
        options={{
          title: t("tabs.budget"),
          tabBarLabel: t("tabs.budget"),
          tabBarIcon: tabIcon("wallet", "wallet-outline"),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("tabs.more"),
          tabBarLabel: t("tabs.more"),
          tabBarIcon: tabIcon("ellipsis-horizontal-circle", "ellipsis-horizontal-circle-outline"),
        }}
      />
    </Tabs>
  );
}
