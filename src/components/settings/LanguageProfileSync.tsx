import { useEffect } from "react";

import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useSafety } from "@/context/SafetyContext";
import { normalizeLanguageCode } from "@/i18n";

/**
 * Mirrors the app language between this device (AsyncStorage, the source of
 * truth for instant boot) and the account (`profiles.language_code`, migration
 * 026) — the same pattern as `ThemeProfileSync`. A device with no explicit
 * saved choice adopts the profile language once; an explicit device choice
 * pushes the new language to the profile (best effort).
 */
export function LanguageProfileSync() {
  const { user } = useAuth();
  const { profile, saveProfile } = useSafety();
  const { language, hydrated, hasDevicePreference, adoptProfileLanguage } = useLanguage();
  const remoteLanguage = profile?.language_code ?? null;

  useEffect(() => {
    if (!hydrated || hasDevicePreference) return;
    if (!remoteLanguage) return;
    adoptProfileLanguage(remoteLanguage);
  }, [hydrated, hasDevicePreference, remoteLanguage, adoptProfileLanguage]);

  useEffect(() => {
    if (!hydrated || !user || !profile || !hasDevicePreference) return;
    if (normalizeLanguageCode(remoteLanguage) === language) return;
    void saveProfile({ language_code: language }).catch(() => undefined);
  }, [hydrated, user, profile, remoteLanguage, language, hasDevicePreference, saveProfile]);

  return null;
}
