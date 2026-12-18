import { Pressable, Text, View } from "react-native";
import { Redirect, router, type Href } from "expo-router";

import { EmptyState } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";

/**
 * Entry route: signed-out → /sign-in, signed-in with incomplete Home Setup
 * (no home_profile row or onboarding_completed = false) → /onboarding,
 * complete → /today. Query failures surface a retry state instead of
 * silently landing on Today.
 */
export default function Index() {
  const { status, errorMessage, refresh } = useOnboarding();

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
        <Pressable
          onPress={() => router.replace("/today")}
          accessibilityRole="button"
          accessibilityLabel="Continue to Today"
          hitSlop={8}
          className="active:opacity-70"
        >
          <Text className="font-inter-medium text-sm text-text-secondary">Continue to Today</Text>
        </Pressable>
      </View>
    );
  }

  const href: Href =
    status === "signed-out" ? "/sign-in" : status === "incomplete" ? "/onboarding" : "/today";

  return <Redirect href={href} />;
}

