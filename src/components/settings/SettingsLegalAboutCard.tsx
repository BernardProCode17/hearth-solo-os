import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { AccordionCard } from "@/components/ui";
import { useI18n } from "@/context/LanguageContext";
import { useThemeColors } from "@/context/ThemeContext";
import { KEEPWELL_APP_VERSION } from "@/lib/feedbackRules";
import { LEGAL_URLS, type LegalDocKey } from "@/lib/legalContent";

const LEGAL_ROWS: { doc: LegalDocKey; label: string; description: string; icon: "shield-checkmark-outline" | "document-text-outline" }[] = [
  {
    doc: "privacy",
    label: "Privacy Policy",
    description: "What Keepwell OS collects and stores",
    icon: "shield-checkmark-outline",
  },
  {
    doc: "terms",
    label: "Terms of Service",
    description: "The rules for using Keepwell OS",
    icon: "document-text-outline",
  },
];

/**
 * Legal & About card (v1.13.0, Batch B): compact Settings section with the
 * Privacy Policy and Terms of Service links (in-app readable screen + live
 * keepwellos.com URLs) alongside the app version.
 */
export function SettingsLegalAboutCard() {
  const { t } = useI18n();
  const colors = useThemeColors();

  return (
    <AccordionCard title="Legal & About" icon="document-text-outline">
      {LEGAL_ROWS.map((row, index) => (
        <Pressable
          key={row.doc}
          onPress={() => router.push({ pathname: "/legal", params: { doc: row.doc } })}
          accessibilityRole="button"
          accessibilityLabel={`Open ${row.label}`}
          className={`flex-row items-center py-3 active:opacity-70 ${
            index > 0 ? "border-t border-border" : ""
          }`}
        >
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Ionicons name={row.icon} size={18} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="font-inter-semibold text-sm text-text-primary">{row.label}</Text>
            <Text className="font-inter-regular text-xs text-text-secondary">{row.description}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </Pressable>
      ))}

      <View className="flex-row items-center justify-between border-t border-border py-3">
        <Text className="font-inter-medium text-sm text-text-secondary">
          {t("settings.appVersion")}
        </Text>
        <Text className="font-inter-semibold text-sm text-text-primary">{KEEPWELL_APP_VERSION}</Text>
      </View>

      <Text className="pb-1 font-inter-regular text-xs text-text-secondary">
        Both documents open in plain language inside the app. Their live web pages are at{" "}
        {LEGAL_URLS.privacy.replace("https://", "")} - use Open in browser on either screen once
        the website launches.
      </Text>
    </AccordionCard>
  );
}
