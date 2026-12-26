import type { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";
import { View } from "react-native";
import { Redirect, Tabs, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateButton } from "@/components/navigation/QuickCreateButton";
import { EmptyState } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTabBar } from "@/context/TabBarContext";
import { useThemeColors } from "@/context/ThemeContext";
import { getHiddenTabBarOptions, type TabBarOption } from "@/lib/tabBarRules";
import { keepwellTokens } from "@/theme/tokens";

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

/** Options for one of the two customizable slot tabs. */
function slotTabOptions(option: TabBarOption) {
  return {
    title: option.label,
    tabBarLabel: option.label,
    tabBarAccessibilityLabel: `${option.label} tab`,
    tabBarIcon: tabIcon(option.icon as IoniconName, option.iconOutline as IoniconName),
  };
}

/**
 * The section tabs (Supplies, Work, Notes, Vehicles, Contacts, Maintenance)
 * open the existing full-screen root-stack section when tapped, exactly like
 * the More hub rows do — the tab press is intercepted so the thin launcher
 * route (which only redirects) never becomes the focused screen.
 */
function slotTabListeners(option: TabBarOption) {
  if (!option.opensFullScreen) return undefined;
  return {
    tabPress: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      router.push(option.route);
    },
  };
}

/**
 * Protected tab shell (#11). v1.12.0: Today, the center + (Quick Create) and
 * More are always pinned; the two remaining slots come from `useTabBar()` —
 * chosen in Settings -> App settings, default Plan + Budget. Slots are declared
 * in bar order [today, slot 1, create, slot 2, more]; every section that is
 * not in a slot is declared with `href: null` so it stays out of the bar while
 * its route still exists.
 */
export default function TabsLayout() {
  const { status, errorMessage, refresh } = useOnboarding();
  const { pendingConfirmationEmail } = useAuth();
  const { t } = useI18n();
  const colors = useThemeColors();
  const { slots, slotOptions } = useTabBar();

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

  const [firstSlot, secondSlot] = slotOptions;
  const hiddenOptions = getHiddenTabBarOptions(slots);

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
          fontFamily: keepwellTokens.fonts.medium,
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
        key={`slot-1-${firstSlot.screen}`}
        name={firstSlot.screen}
        options={slotTabOptions(firstSlot)}
        listeners={slotTabListeners(firstSlot)}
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
        key={`slot-2-${secondSlot.screen}`}
        name={secondSlot.screen}
        options={slotTabOptions(secondSlot)}
        listeners={slotTabListeners(secondSlot)}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("tabs.more"),
          tabBarLabel: t("tabs.more"),
          tabBarIcon: tabIcon("ellipsis-horizontal-circle", "ellipsis-horizontal-circle-outline"),
        }}
      />
      {hiddenOptions.map((option) => (
        <Tabs.Screen key={`hidden-${option.screen}`} name={option.screen} options={{ href: null }} />
      ))}
    </Tabs>
  );
}