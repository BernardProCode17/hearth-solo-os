import type { ComponentProps } from "react";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccordionCard, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { trackDataExported } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import {
  exportAllUserData,
  exportAllUserDataPdf,
  exportTableCsv,
  fetchAllUserData,
  getDataExportErrorMessage,
} from "@/lib/dataExport";
import { CSV_TABLE_OPTIONS } from "@/lib/exportCsvRules";
import {
  buildExportPayload,
  type DataExportPayload,
  type ExportTableKey,
} from "@/lib/exportRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];
type ExportAction = "json" | "pdf" | "csv";

export type SettingsDataSafetyCardProps = {
  profileEmail?: string | null;
};

const SAFETY_LINKS: { label: string; description: string; href: Href; icon: "shield-checkmark-outline" | "folder-open-outline" }[] = [
  {
    label: "Safety & ICE Card",
    description: "Medical info, contacts, pet care, PDF export",
    href: "/safety",
    icon: "shield-checkmark-outline",
  },
  {
    label: "Vault",
    description: "Private home documents",
    href: "/vault",
    icon: "folder-open-outline",
  },
];

function ExportButton({
  icon,
  label,
  active,
  disabled,
  onPress,
}: {
  icon: IoniconName;
  label: string;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const blocked = disabled || active;
  return (
    <Pressable
      onPress={onPress}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        "mt-2 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
        disabled && "opacity-60",
      )}
    >
      {active ? (
        <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
      ) : (
        <>
          <Ionicons name={icon} size={16} color={keepwellTokens.colors.primary} />
          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * Data & Safety section (v1.5.1 accordion, v1.5.2 export formats): JSON
 * backup, printable PDF summary (expo-print + expo-sharing via `pdfExport`),
 * and spreadsheet-ready CSV per table (chooser lists every table with counts).
 * Vault files stay metadata only in every format.
 */
export function SettingsDataSafetyCard({ profileEmail }: SettingsDataSafetyCardProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [activeExport, setActiveExport] = useState<ExportAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvPayload, setCsvPayload] = useState<DataExportPayload | null>(null);
  const [csvExportingKey, setCsvExportingKey] = useState<ExportTableKey | null>(null);

  const busy = activeExport !== null;
  const email = profileEmail ?? user?.email ?? null;

  const handleExportJson = async () => {
    if (busy) return;
    if (!user) {
      setError("Sign in to export your data.");
      return;
    }
    setError(null);
    setNotice(null);
    setActiveExport("json");
    try {
      const result = await exportAllUserData(user.id, email);
      trackDataExported("json");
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
      setActiveExport(null);
    }
  };

  const handleExportPdf = async () => {
    if (busy) return;
    if (!user) {
      setError("Sign in to export your data.");
      return;
    }
    setError(null);
    setNotice(null);
    setActiveExport("pdf");
    try {
      const result = await exportAllUserDataPdf(user.id, email);
      trackDataExported("pdf");
      setNotice(
        result.method === "share"
          ? `PDF ready (${result.fileName}) - choose where to save or send it.`
          : "Opened the print dialog - choose Save as PDF.",
      );
    } catch (exportError) {
      setError(getDataExportErrorMessage(exportError));
    } finally {
      setActiveExport(null);
    }
  };

  const openCsvPicker = async () => {
    if (busy) return;
    if (!user) {
      setError("Sign in to export your data.");
      return;
    }
    setError(null);
    setNotice(null);
    setActiveExport("csv");
    try {
      const data = await fetchAllUserData(user.id);
      setCsvPayload(
        buildExportPayload({ user: { id: user.id, email }, data }),
      );
      setCsvOpen(true);
    } catch (exportError) {
      setError(getDataExportErrorMessage(exportError));
    } finally {
      setActiveExport(null);
    }
  };

  const handleExportCsv = async (tableKey: ExportTableKey) => {
    if (!csvPayload || busy) return;
    setError(null);
    setNotice(null);
    setActiveExport("csv");
    setCsvExportingKey(tableKey);
    try {
      const result = await exportTableCsv(csvPayload, tableKey);
      trackDataExported("csv");
      if (result.method === "download") {
        setNotice(`Downloaded ${result.fileName} (${result.rowCount} rows).`);
      } else if (result.method === "share") {
        setNotice(`Exported ${result.fileName} (${result.rowCount} rows).`);
      } else {
        setNotice(`Saved ${result.fileName} to ${result.uri ?? "your device"}.`);
      }
      setCsvOpen(false);
    } catch (exportError) {
      setError(getDataExportErrorMessage(exportError));
    } finally {
      setCsvExportingKey(null);
      setActiveExport(null);
    }
  };

  return (
    <AccordionCard title="Data & Safety" icon="shield-checkmark-outline">
      <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
        JSON backup, a printable PDF summary, or spreadsheet-ready CSV. Vault files are listed as
        metadata only.
      </Text>

      <ExportButton
        icon="download-outline"
        label="Export JSON"
        active={activeExport === "json"}
        disabled={!user || busy}
        onPress={() => void handleExportJson()}
      />
      <ExportButton
        icon="document-text-outline"
        label="Export PDF summary"
        active={activeExport === "pdf"}
        disabled={!user || busy}
        onPress={() => void handleExportPdf()}
      />
      <ExportButton
        icon="grid-outline"
        label="Export CSV..."
        active={activeExport === "csv" && csvExportingKey === null}
        disabled={!user || busy}
        onPress={() => void openCsvPicker()}
      />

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
              <Ionicons name={link.icon} size={18} color={keepwellTokens.colors.primary} />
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
              color={keepwellTokens.colors.textSecondary}
            />
          </Pressable>
        ))}
      </View>

      <Modal visible={csvOpen} transparent animationType="slide" onRequestClose={() => setCsvOpen(false)}>
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
          <Pressable
            onPress={() => setCsvOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close CSV table picker"
            className="absolute inset-0"
          />
          <View
            className="max-h-[80%] overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 14 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center px-4 pb-2 pt-3">
              <Text className="flex-1 font-inter-bold text-lg text-text-primary">Export CSV</Text>
              <Pressable
                onPress={() => setCsvOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close CSV table picker"
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
              >
                <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
            </View>
            <Text className="px-4 font-inter-regular text-xs text-text-secondary">
              Pick a table - one spreadsheet-ready file per table.
            </Text>
            <ScrollView
              className="mt-1 px-4"
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {CSV_TABLE_OPTIONS.map((option, index) => {
                const count = csvPayload?.counts[option.key] ?? 0;
                const empty = count === 0;
                const rowBusy = csvExportingKey === option.key;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => void handleExportCsv(option.key)}
                    disabled={empty || busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Export ${option.label} as CSV`}
                    className={cn(
                      "flex-row items-center justify-between py-3 active:opacity-70",
                      index > 0 && "border-t border-border",
                      empty && "opacity-50",
                    )}
                  >
                    <View className="flex-1 pr-3">
                      <Text className="font-inter-medium text-sm text-text-primary">
                        {option.label}
                      </Text>
                      <Text
                        style={tabularNums}
                        className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                      >
                        {count} {count === 1 ? "row" : "rows"}
                      </Text>
                    </View>
                    {rowBusy ? (
                      <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
                    ) : (
                      <Ionicons
                        name="download-outline"
                        size={16}
                        color={keepwellTokens.colors.primary}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </AccordionCard>
  );
}
