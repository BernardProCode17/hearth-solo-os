import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { Card, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { exportAllUserData, getDataExportErrorMessage } from "@/lib/dataExport";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

export type SettingsDataSafetyCardProps = {
  profileEmail?: string | null;
};

const SAFETY_LINKS: { label: string; description: string; href: Href; icon: "shield-checkmark-outline" | "folder-open-outline" }[] = [
  {
    label: "Safety & ICE Card",
    description: "Medical info, contacts, pet care, and PDF export",
    href: "/safety",
    icon: "shield-checkmark-outline",
  },
  {
    label: "Vault",
    description: "Private home documents and search",
    href: "/vault",
    icon: "folder-open-outline",
  },
];

/** Data & Safety card: JSON export + quick links to Safety/Vault. */
export function SettingsDataSafetyCard({ profileEmail }: SettingsDataSafetyCardProps) {
  const { user } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    if (exporting) return;
    if (!user) {
      setError("Sign in to export your data.");
      return;
    }
    setError(null);
    setNotice(null);
    setExporting(true);
    try {
      const result = await exportAllUserData(user.id, profileEmail ?? user.email ?? null);
      if (result.method === "download") {
        setNotice(`Downloaded ${result.fileName}.`);
      } else if (result.method === "share") {
        setNotice(`Exported ${result.fileName}.`);
      } else {
        setNotice(`Saved ${result.fileName} to ${result.uri ?? "your device"}.`);
      }
    } catch (exportError) {
      setError(getDataExportErrorMessage(exportError));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card className="mt-4">
      <Text className="font-inter-semibold text-base text-text-primary">Data & Safety</Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Export everything in one JSON file (profile, home setup, tasks, calendar, budget, notes,
        supplies, document metadata, and ICE card). Vault files and photos are listed as metadata
        only.
      </Text>

      <Pressable
        onPress={() => void handleExport()}
        disabled={exporting}
        accessibilityRole="button"
        accessibilityLabel="Export all data as JSON"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
          (exporting || !user) && "opacity-60",
        )}
      >
        {exporting ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : (
          <>
            <Ionicons name="download-outline" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
              Export all data (JSON)
            </Text>
          </>
        )}
      </Pressable>
      {notice ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{notice}</Text>
      ) : null}
      {error ? <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} /> : null}

      <View className="mt-4 border-t border-border pt-1">
        {SAFETY_LINKS.map((link) => (
          <Pressable
            key={link.label}
            onPress={() => router.push(link.href)}
            accessibilityRole="button"
            accessibilityLabel={link.label}
            className="flex-row items-center py-3 active:opacity-70"
          >
            <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Ionicons name={link.icon} size={18} color={hearthTokens.colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-sm text-text-primary">{link.label}</Text>
              <Text className="font-inter-regular text-xs text-text-secondary">
                {link.description}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={hearthTokens.colors.textSecondary}
            />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
