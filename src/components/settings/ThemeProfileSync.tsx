import { useEffect } from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTheme } from "@/context/ThemeContext";
import { normalizeThemeId } from "@/theme/themes";

/**
 * Mirrors the light-mode theme between this device (AsyncStorage, the source
 * of truth for instant boot) and the account (`home_profile.theme`, migration
 * 023). A device with no saved preference adopts the profile theme once; a
 * device change pushes the new theme to the profile (best effort).
 */
export function ThemeProfileSync() {
  const { user } = useAuth();
  const { profile, updateHomeProfile } = useOnboarding();
  const { themeId, hydrated, hasDevicePreference, adoptProfileTheme } = useTheme();
  const remoteTheme = profile?.theme ?? null;

  useEffect(() => {
    if (!hydrated || hasDevicePreference) return;
    if (!remoteTheme) return;
    const normalized = normalizeThemeId(remoteTheme);
    if (normalized !== themeId) adoptProfileTheme(normalized);
  }, [hydrated, hasDevicePreference, remoteTheme, themeId, adoptProfileTheme]);

  useEffect(() => {
    if (!hydrated || !user || !profile || !hasDevicePreference) return;
    if (normalizeThemeId(remoteTheme) === themeId) return;
    void updateHomeProfile({ theme: themeId }).catch(() => undefined);
  }, [hydrated, user, profile, remoteTheme, themeId, hasDevicePreference, updateHomeProfile]);

  return null;
}
