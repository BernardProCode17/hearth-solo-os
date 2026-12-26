import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { useI18n } from "@/context/LanguageContext";

export type TodayHeaderProps = {
  /** Subtle uppercase date micro-label, e.g. "FRIDAY, DECEMBER 20". */
  dateMicroLabel: string;
  /** Time-of-day greeting, e.g. "Good evening, Alex". */
  greeting: string;
  /** Two-character initials (fallback when no avatar is set). */
  initials: string;
  /** Private `avatars` Storage path from `profiles.avatar_url`. */
  avatarPath?: string | null;
  /** Display name for the initials fallback. */
  name?: string | null;
  /** Email for the initials fallback. */
  email?: string | null;
  /** Bumped on focus / pull-to-refresh to refresh the signed avatar URL. */
  avatarRefreshKey?: number | string;
  onPressAvatar: () => void;
};

/**
 * Today dashboard header (v1.5 UI): uppercase date micro-label, time-of-day
 * greeting, and a circular profile avatar that opens Profile. The avatar
 * resolves the private `avatars` signed URL and falls back to initials on any
 * load error (never a blank circle).
 */
export function TodayHeader({
  dateMicroLabel,
  greeting,
  initials,
  avatarPath,
  name,
  email,
  avatarRefreshKey = 0,
  onPressAvatar,
}: TodayHeaderProps) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();

  return (
    <View className="bg-surface px-4 pb-3" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text
            className="font-inter-medium text-[11px] uppercase text-text-secondary"
            style={{ letterSpacing: 0.8 }}
            numberOfLines={1}
          >
            {dateMicroLabel}
          </Text>
          <Text className="mt-1 font-inter-bold text-2xl text-text-primary" numberOfLines={1}>
            {greeting}
          </Text>
        </View>
        <Pressable
          onPress={onPressAvatar}
          accessibilityRole="button"
          accessibilityLabel={t("settings.openProfileA11y")}
          hitSlop={8}
          className="active:opacity-80"
        >
          <ProfileAvatar
            avatarPath={avatarPath}
            name={name ?? initials}
            email={email}
            size={40}
            refreshKey={avatarRefreshKey}
          />
        </Pressable>
      </View>
    </View>
  );
}
