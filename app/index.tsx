import { View } from "react-native";
import { Redirect, type Href } from "expo-router";

import { EmptyState } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";

/**
 * Entry route: signed-out → /sign-in, signed-in with incomplete Home Setup
 * (no home_profile row or onboarding_completed = false) → /onboarding,
 * complete → /today. Query failures surface a retry state only — there is no
 * link into protected tabs while the onboarding status is unknown.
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
      </View>
    );
  }

  const href: Href =
    status === "signed-out" ? "/sign-in" : status === "incomplete" ? "/onboarding" : "/today";

  return <Redirect href={href} />;
}

