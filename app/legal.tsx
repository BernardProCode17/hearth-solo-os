import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { ScreenHeader } from "@/components/ui";
import { getLegalDocument } from "@/lib/legalContent";
import { goBackOr } from "@/lib/navigation";
import { keepwellTokens } from "@/theme/tokens";

/**
 * Privacy Policy / Terms of Service screen (v1.13.0, Batch B).
 * Route: /legal?doc=privacy (default) | /legal?doc=terms.
 * Readable in-app summary of what Keepwell OS actually collects and stores,
 * with an "Open in browser" button for the live keepwellos.com URLs (launching
 * in Batch D). Reached from Settings, Legal & About, and the sign-in /
 * onboarding legal footers.
 */
export default function LegalScreen() {
  const params = useLocalSearchParams<{ doc?: string }>();
  const doc = getLegalDocument(params.doc);

  const handleOpenInBrowser = async () => {
    try {
      await WebBrowser.openBrowserAsync(doc.url);
    } catch {
      try {
        await Linking.openURL(doc.url);
      } catch {
        // Nothing else to try - the URL is also shown as text below the button.
      }
    }
  };

  const handleEmail = async (email: string) => {
    try {
      await Linking.openURL(`mailto:${email}`);
    } catch {
      // Nothing else to try - the address is still readable on the link itself.
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title={doc.title} backLabel="Back" onBack={() => goBackOr("/sign-in")} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="font-inter-medium text-[11px] uppercase text-text-secondary">
          {doc.effectiveLabel}
        </Text>
        <Text className="mt-3 font-inter-regular text-sm leading-5 text-text-primary">
          {doc.intro}
        </Text>

        {doc.sections.map((section) => (
          <View
            key={section.heading}
            className="mt-4 rounded-2xl border border-border bg-surface p-4"
          >
            <Text className="font-inter-semibold text-base text-text-primary">
              {section.heading}
            </Text>
            {section.paragraphs.map((paragraph, index) => (
              <Text
                key={index}
                className="mt-2 font-inter-regular text-sm leading-5 text-text-secondary"
              >
                {paragraph}
              </Text>
            ))}
            {section.bullets ? (
              <View className="mt-1">
                {section.bullets.map((bullet, index) => (
                  <View key={index} className="mt-2 flex-row">
                    <Text className="mr-2 font-inter-semibold text-xs text-primary">•</Text>
                    <Text className="flex-1 font-inter-regular text-sm leading-5 text-text-secondary">
                      {bullet}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {section.contactEmail ? (
              <Pressable
                onPress={() => void handleEmail(section.contactEmail ?? "")}
                accessibilityRole="link"
                accessibilityLabel={`Email ${section.contactEmail}`}
                hitSlop={6}
                className="mt-2.5 flex-row items-center self-start rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80"
              >
                <Ionicons name="mail-outline" size={16} color={keepwellTokens.colors.primary} />
                <Text
                  numberOfLines={1}
                  className="ml-1.5 font-inter-semibold text-sm text-primary"
                >
                  {section.contactEmail}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <Pressable
          onPress={() => void handleOpenInBrowser()}
          accessibilityRole="button"
          accessibilityLabel={`Open ${doc.title} in browser`}
          className="mt-5 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-3 active:opacity-80"
        >
          <Ionicons name="open-outline" size={16} color={keepwellTokens.colors.primary} />
          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Open in browser</Text>
        </Pressable>
        <Text className="mt-2 text-center font-inter-regular text-[11px] text-text-secondary">
          Opens {doc.url}. The live page launches with keepwellos.com - this in-app summary matches
          it until then.
        </Text>
      </ScrollView>
    </View>
  );
}
