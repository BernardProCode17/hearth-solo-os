import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import {
  SettingsCloudSyncCard,
  SettingsSignOutCard,
} from "@/components/settings/SettingsCloudSyncCard";
import { SettingsDataSafetyCard } from "@/components/settings/SettingsDataSafetyCard";
import { SettingsHomeSetupCard } from "@/components/settings/SettingsHomeSetupCard";
import { SettingsPreferencesCard } from "@/components/settings/SettingsPreferencesCard";
import { Card, InlineError, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { goBackOr } from "@/lib/navigation";
import { hearthTokens } from "@/theme/tokens";

/**
 * Settings (#12). Lives on the root Stack so the bottom tab bar stays hidden,
 * matching Profile. The "< Back" link returns to whichever screen pushed it
 * (Today or More), falling back to Today when deep-linked.
 */
export default function SettingsScreen() {
  const { user } = useAuth();
  const { profile: homeProfile, updateHomeProfile } = useOnboarding();
  const { profile, error, refresh } = useSafety();
  const [refreshing, setRefreshing] = useState(false);
  const [avatarRefreshKey, setAvatarRefreshKey] = useState(0);

  // Refresh the 1-hour avatar signed URL when Settings gains focus (e.g. returning from Profile).
  useFocusEffect(
    useCallback(() => {
      setAvatarRefreshKey((key) => key + 1);
    }, []),
  );

  const signedIn = user !== null;
  const displayName = profile?.full_name?.trim() || user?.email || "Your profile";
  const displayEmail = profile?.email ?? user?.email ?? "Add your contact details";

  const handleRefresh = async () => {
    setRefreshing(true);
    setAvatarRefreshKey((key) => key + 1);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Settings" backLabel="Back" onBack={() => goBackOr("/today")} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => void handleRefresh()}
            className="mb-3"
          />
        ) : null}

        <Card
          onPress={() => router.push("/settings/profile")}
          accessibilityLabel="Open profile"
          className="flex-row items-center"
        >
          <ProfileAvatar
            avatarPath={profile?.avatar_url}
            name={profile?.full_name}
            email={displayEmail}
            size={48}
            refreshKey={avatarRefreshKey}
          />
          <View className="ml-3 flex-1">
            <Text className="font-inter-semibold text-base text-text-primary" numberOfLines={1}>
              {displayName}
            </Text>
            <Text className="font-inter-regular text-sm text-text-secondary" numberOfLines={1}>
              {displayEmail}
            </Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              Profile, photo, and emergency contact
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={hearthTokens.colors.textSecondary} />
        </Card>

        <SettingsHomeSetupCard
          homeProfile={homeProfile}
          signedIn={signedIn}
          onUpdate={updateHomeProfile}
        />

        <Card
          onPress={() =>
            router.push({ pathname: "/onboarding", params: { replay: "1" } })
          }
          accessibilityLabel="Replay onboarding"
          className="mt-4 flex-row items-center"
        >
          <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
            <Ionicons name="refresh-outline" size={20} color={hearthTokens.colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="font-inter-semibold text-base text-text-primary">
              Replay onboarding
            </Text>
            <Text className="font-inter-regular text-xs text-text-secondary">
              Walk through Home Setup again to test the flow — your account and data stay as they
              are.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={hearthTokens.colors.textSecondary} />
        </Card>

        <SettingsPreferencesCard
          homeProfile={homeProfile}
          signedIn={signedIn}
          onUpdate={updateHomeProfile}
        />

        <SettingsDataSafetyCard profileEmail={profile?.email ?? user?.email ?? null} />

        <SettingsCloudSyncCard />

        <SettingsSignOutCard />
      </ScrollView>
    </View>
  );
}
