import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { ConfirmEmailBanner } from "@/components/auth/ConfirmEmailBanner";
import { AccessTagBadges } from "@/components/profile/AccessTagBadges";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { SettingsAccountDeleteCard } from "@/components/settings/SettingsAccountDeleteCard";
import { SettingsAppSettingsCard } from "@/components/settings/SettingsAppSettingsCard";
import {
  SettingsCloudSyncCard,
  SettingsSignOutCard,
} from "@/components/settings/SettingsCloudSyncCard";
import { SettingsDataSafetyCard } from "@/components/settings/SettingsDataSafetyCard";
import { SettingsDevSeedCard } from "@/components/settings/SettingsDevSeedCard";
import { SettingsHomeSetupCard } from "@/components/settings/SettingsHomeSetupCard";
import { SettingsLegalAboutCard } from "@/components/settings/SettingsLegalAboutCard";
import { SettingsPreferencesCard } from "@/components/settings/SettingsPreferencesCard";
import { AccordionCard, Card, InlineError, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { goBackOr } from "@/lib/navigation";

/**
 * Settings (#12, v1.5.1): every subsection sits in a collapsible AccordionCard
 * so key controls stay easy to find without endless scrolling. Home Setup and
 * Preferences start expanded; Data & Safety, Cloud Sync, and Account start
 * collapsed. Lives on the root Stack so the bottom tab bar stays hidden.
 */
export default function SettingsScreen() {
  const { user } = useAuth();
  const { profile: homeProfile, updateHomeProfile } = useOnboarding();
  const { profile, error, refresh } = useSafety();
  const { t } = useI18n();
  const colors = useThemeColors();
  const [refreshing, setRefreshing] = useState(false);
  const [avatarRefreshKey, setAvatarRefreshKey] = useState(0);

  // Refresh the 1-hour avatar signed URL when Settings gains focus (e.g. returning from Profile).
  useFocusEffect(
    useCallback(() => {
      setAvatarRefreshKey((key) => key + 1);
    }, []),
  );

  const signedIn = user !== null;
  const displayName =
    profile?.full_name?.trim() ||
    profile?.preferred_name?.trim() ||
    user?.email ||
    t("settings.profileFallbackName");
  const displayEmail = profile?.email ?? user?.email ?? t("settings.profileFallbackEmail");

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
      <ScreenHeader
        title={t("settings.title")}
        backLabel={t("common.back")}
        onBack={() => goBackOr("/today")}
      />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <ConfirmEmailBanner />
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
          accessibilityLabel={t("settings.openProfileA11y")}
          className="flex-row items-center"
        >
          <ProfileAvatar
            avatarPath={profile?.avatar_url}
            name={profile?.full_name ?? profile?.preferred_name}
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
            <AccessTagBadges
              accessTags={profile?.access_tags}
              isAdmin={profile?.is_admin}
              className="mt-1"
            />
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Card>

        <SettingsHomeSetupCard
          homeProfile={homeProfile}
          signedIn={signedIn}
          onUpdate={updateHomeProfile}
        />

        <SettingsPreferencesCard
          homeProfile={homeProfile}
          signedIn={signedIn}
          onUpdate={updateHomeProfile}
        />

        <SettingsAppSettingsCard signedIn={signedIn} />

        <SettingsDataSafetyCard profileEmail={profile?.email ?? user?.email ?? null} />

        {__DEV__ ? <SettingsDevSeedCard /> : null}

        <SettingsCloudSyncCard />

        <SettingsLegalAboutCard />

        <AccordionCard title={t("settings.account")} icon="person-circle-outline">
          <Pressable
            onPress={() => router.push({ pathname: "/onboarding", params: { replay: "1" } })}
            accessibilityRole="button"
            accessibilityLabel={t("settings.replayOnboarding")}
            className="flex-row items-center py-3 active:opacity-70"
          >
            <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Ionicons name="refresh-outline" size={18} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-sm text-text-primary">
                {t("settings.replayOnboarding")}
              </Text>
              <Text className="font-inter-regular text-xs text-text-secondary">
                {t("settings.replayOnboardingDesc")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </Pressable>
          <View className="border-t border-border">
            <SettingsSignOutCard />
          </View>
          <View className="border-t border-border">
            <SettingsAccountDeleteCard />
          </View>
        </AccordionCard>
      </ScrollView>
    </View>
  );
}
