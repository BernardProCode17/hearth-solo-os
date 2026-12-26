import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { canImportFromDevice, importContactsFromDevice, importContactsFromVcfFile } from "@/lib/contactImport";
import {
  markDuplicateCandidates,
  selectCandidatesToImport,
  type ContactImportCandidate,
} from "@/lib/contactImportRules";
import { keepwellTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

export type ContactImportModalProps = {
  visible: boolean;
  /** Saved contacts (used to flag duplicates so they are never imported twice). */
  existingContacts: ContactRow[];
  onClose: () => void;
  onImport: (candidates: ContactImportCandidate[]) => Promise<void>;
};

/**
 * Import contacts bottom-sheet (v1.9.0, Batch 3): pull names, phones, and
 * emails from the phone's address book (`expo-contacts`, native) or a picked
 * `.vcf` (vCard) export on any platform. Candidates can be toggled one by one;
 * contacts that already exist are flagged and skipped.
 */
export function ContactImportModal({
  visible,
  existingContacts,
  onClose,
  onImport,
}: ContactImportModalProps) {
  const insets = useSafeAreaInsets();
  const [candidates, setCandidates] = useState<ContactImportCandidate[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCandidates([]);
    setSelectedKeys([]);
    setLoading(false);
    setImporting(false);
    setError(null);
    setSourceLabel(null);
  }, [visible]);

  const applyCandidates = (found: ContactImportCandidate[], label: string) => {
    const marked = markDuplicateCandidates(found, existingContacts);
    setCandidates(marked);
    setSelectedKeys(marked.filter((entry) => !entry.duplicate).map((entry) => entry.key));
    setSourceLabel(label);
    if (marked.length === 0) setError("No contacts with a name were found.");
  };

  const loadFromDevice = async () => {
    if (loading || importing) return;
    setLoading(true);
    setError(null);
    try {
      applyCandidates(await importContactsFromDevice(), "phone address book");
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Could not read your phone contacts.",
      );
    } finally {
      setLoading(false);
    }
  };

  const loadFromFile = async () => {
    if (loading || importing) return;
    setLoading(true);
    setError(null);
    try {
      const found = await importContactsFromVcfFile();
      if (found.length > 0) applyCandidates(found, "vCard file");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not read that file.");
    } finally {
      setLoading(false);
    }
  };

  const toggleCandidate = (key: string) => {
    if (importing) return;
    setSelectedKeys((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    );
  };

  const selectedCount = selectCandidatesToImport(candidates, selectedKeys).length;
  const busy = loading || importing;

  const handleImport = async () => {
    if (busy) return;
    const picked = selectCandidatesToImport(candidates, selectedKeys);
    if (picked.length === 0) {
      setError("Select at least one contact to import.");
      return;
    }
    setImporting(true);
    setError(null);
    try {
      await onImport(picked);
      onClose();
    } catch (importError) {
      setError(
        importError instanceof Error ? importError.message : "Could not import those contacts.",
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close contact import"
          className="absolute inset-0"
        />
        <View
          className="max-h-[88%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">Import contacts</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close contact import"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <Text className="font-inter-regular text-xs text-text-secondary">
              Bring in names, phone numbers, and emails from your phone or a .vcf export. You
              choose which ones to keep — anything already in Contacts is skipped.
            </Text>

            <View className="mt-3 flex-row gap-2">
              {canImportFromDevice() ? (
                <Pressable
                  onPress={() => void loadFromDevice()}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Import from phone"
                  className={cn(
                    "flex-1 items-center justify-center rounded-xl bg-primary px-3 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-white">From phone</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => void loadFromFile()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Import from a .vcf file"
                className={cn(
                  "flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-3 py-3 active:opacity-80",
                  busy && "opacity-60",
                )}
              >
                <Text className="font-inter-semibold text-sm text-text-primary">
                  From .vcf file
                </Text>
              </Pressable>
            </View>

            {loading ? (
              <View className="items-center py-6">
                <ActivityIndicator color={keepwellTokens.colors.primary} />
              </View>
            ) : null}

            {candidates.length > 0 ? (
              <>
                <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
                  {candidates.length} {candidates.length === 1 ? "contact" : "contacts"} from your{" "}
                  {sourceLabel ?? "import"}
                </Text>
                <View className="mt-2 rounded-xl border border-border">
                  {candidates.map((candidate, index) => (
                    <ImportCandidateRow
                      key={candidate.key}
                      candidate={candidate}
                      divider={index > 0}
                      selected={selectedKeys.includes(candidate.key)}
                      disabled={importing}
                      onToggle={() => toggleCandidate(candidate.key)}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>


          <View className="mt-2 flex-row gap-2 px-4">
            <Pressable
              onPress={onClose}
              disabled={importing}
              accessibilityRole="button"
              accessibilityLabel="Cancel import"
              className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleImport()}
              disabled={busy || selectedCount === 0}
              accessibilityRole="button"
              accessibilityLabel={`Import ${selectedCount} selected contacts`}
              className={cn(
                "flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80",
                (busy || selectedCount === 0) && "opacity-60",
              )}
            >
              {importing ? (
                <ActivityIndicator color={keepwellTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-sm text-white">
                  {selectedCount > 0 ? `Import ${selectedCount}` : "Import"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

type ImportCandidateRowProps = {
  candidate: ContactImportCandidate;
  divider: boolean;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
};

function ImportCandidateRow({
  candidate,
  divider,
  selected,
  disabled,
  onToggle,
}: ImportCandidateRowProps) {
  const meta = [candidate.phone, candidate.email]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
  const checked = selected && !candidate.duplicate;

  return (
    <Pressable
      onPress={onToggle}
      disabled={candidate.duplicate || disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={`Import ${candidate.fullName}`}
      accessibilityState={{ checked, disabled: candidate.duplicate }}
      className={cn(
        "flex-row items-center px-3 py-2.5 active:bg-surface-secondary",
        divider && "border-t border-border",
        candidate.duplicate && "opacity-50",
      )}
    >
      <Ionicons
        name={
          candidate.duplicate
            ? "remove-circle-outline"
            : checked
              ? "checkmark-circle"
              : "ellipse-outline"
        }
        size={20}
        color={checked ? keepwellTokens.colors.primary : keepwellTokens.colors.textSecondary}
      />
      <View className="ml-2 flex-1">
        <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
          {candidate.fullName}
        </Text>
        <Text
          className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
          numberOfLines={1}
        >
          {candidate.duplicate
            ? "Already saved in Contacts"
            : meta.length > 0
              ? meta
              : "Name only"}
        </Text>
      </View>
    </Pressable>
  );
}
