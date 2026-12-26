import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { FormSheetModal, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import {
  DELETE_ACCOUNT_CONFIRM_WORD,
  isDeleteAccountConfirmationValid,
} from "@/lib/accountDeletionRules";
import { exportAllUserData, getDataExportErrorMessage } from "@/lib/dataExport";
import { keepwellTokens } from "@/theme/tokens";

export type DeleteAccountModalProps = {
  visible: boolean;
  onClose: () => void;
};

type DeleteAccountStep = "explain" | "confirm";

const DELETED_ITEMS = [
  "Your sign-in (your account email and password / Google link) - you won't be able to sign back in.",
  "All household data saved to your account: tasks and reminders, budget, work, supplies, notes, home care, maintenance, lease, vehicles, IDs, contacts, and Safety & ICE.",
  "Every uploaded file in your private Vault, maintenance photos, note photos, vehicle photos, and your profile photo.",
  "Quick feedback you sent and your support tickets.",
] as const;

/**
 * Two-step account deletion sheet (v1.13.0, Batch B):
 *   1. Explain exactly what is removed, with a quick "Export your data first"
 *      JSON backup action.
 *   2. Require the user to type DELETE to enable "Delete permanently".
 * On success the modal closes and routes to /sign-in; on failure the modal
 * stays open with an honest inline error and nothing local is wiped.
 */
export function DeleteAccountModal({ visible, onClose }: DeleteAccountModalProps) {
  const { user, deleteAccount } = useAuth();
  const [step, setStep] = useState<DeleteAccountStep>("explain");
  const [typed, setTyped] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start fresh every time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setStep("explain");
    setTyped("");
    setExporting(false);
    setExportNotice(null);
    setExportError(null);
    setDeleting(false);
    setError(null);
  }, [visible]);

  const canDelete = isDeleteAccountConfirmationValid(typed) && !deleting;

  const handleClose = () => {
    if (deleting) return;
    onClose();
  };

  const handleExport = async () => {
    if (exporting || deleting || !user) return;
    setExporting(true);
    setExportNotice(null);
    setExportError(null);
    try {
      const result = await exportAllUserData(user.id, user.email ?? null);
      if (result.method === "download") {
        setExportNotice(`Downloaded ${result.fileName}.`);
      } else if (result.method === "share") {
        setExportNotice(`Exported ${result.fileName}.`);
      } else {
        setExportNotice(`Saved ${result.fileName} to ${result.uri ?? "your device"}.`);
      }
    } catch (exportFailure) {
      setExportError(getDataExportErrorMessage(exportFailure));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    setError(null);
    const result = await deleteAccount();
    if (!result.ok) {
      // Honest failure: keep the modal open, keep the typed value, wipe nothing.
      setError(result.message);
      setDeleting(false);
      return;
    }
    setDeleting(false);
    onClose();
    router.replace("/sign-in");
  };

  return (
    <FormSheetModal
      visible={visible}
      onClose={handleClose}
      title="Delete account"
      closeLabel="Close delete account"
    >
      {step === "explain" ? (
        <View>
          <View className="flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
            <Ionicons name="warning-outline" size={18} color={keepwellTokens.colors.error} />
            <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">
              This permanently deletes your Keepwell OS account. It can&apos;t be undone.
            </Text>
          </View>

          <Text className="mt-4 font-inter-semibold text-sm text-text-primary">
            Deleting your account removes:
          </Text>
          {DELETED_ITEMS.map((item, index) => (
            <View key={index} className="mt-2 flex-row">
              <Text className="mr-2 font-inter-semibold text-xs text-error">•</Text>
              <Text className="flex-1 font-inter-regular text-sm leading-5 text-text-secondary">
                {item}
              </Text>
            </View>
          ))}

          <View className="mt-4 rounded-xl border border-border bg-surface-secondary p-3">
            <Text className="font-inter-medium text-xs text-text-secondary">
              Want a copy first? Save a JSON backup of every table before you go. Vault files are
              listed as file paths only.
            </Text>
            <Pressable
              onPress={() => void handleExport()}
              disabled={exporting || deleting || !user}
              accessibilityRole="button"
              accessibilityLabel="Export your data first"
              className={cn(
                "mt-2.5 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
                (exporting || deleting || !user) && "opacity-60",
              )}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
              ) : (
                <>
                  <Ionicons
                    name="download-outline"
                    size={16}
                    color={keepwellTokens.colors.primary}
                  />
                  <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                    Export your data first
                  </Text>
                </>
              )}
            </Pressable>
            {exportNotice ? (
              <Text className="mt-2 font-inter-medium text-xs text-success">{exportNotice}</Text>
            ) : null}
            {exportError ? (
              <InlineError
                message={exportError}
                className="mt-2"
                onDismiss={() => setExportError(null)}
              />
            ) : null}
          </View>

          <View className="mt-4 flex-row gap-2">
            <Pressable
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel account deletion"
              className="flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-secondary">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setError(null);
                setStep("confirm");
              }}
              accessibilityRole="button"
              accessibilityLabel="Continue to account deletion confirmation"
              className="flex-1 items-center justify-center rounded-xl border border-error bg-error-soft px-4 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-error">Continue</Text>
            </Pressable>
          </View>
          <Text className="mt-2 text-center font-inter-regular text-[11px] text-text-secondary">
            Nothing has been deleted yet.
          </Text>
        </View>
      ) : (
        <View>
          <Text className="font-inter-semibold text-sm text-text-primary">
            Type {DELETE_ACCOUNT_CONFIRM_WORD} to confirm
          </Text>
          <Text className="mt-1 font-inter-regular text-sm leading-5 text-text-secondary">
            This is your last step. Deleting your account permanently removes your sign-in, all
            household data, uploaded files, and support history. It can&apos;t be undone.
          </Text>

          <TextInput
            value={typed}
            onChangeText={(next) => {
              setTyped(next);
              setError(null);
            }}
            editable={!deleting}
            placeholder={DELETE_ACCOUNT_CONFIRM_WORD}
            placeholderTextColor={keepwellTokens.colors.textSecondary}
            accessibilityLabel={`Type ${DELETE_ACCOUNT_CONFIRM_WORD} to confirm account deletion`}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={() => void handleDelete()}
            className="mt-3 rounded-xl border border-border-strong bg-canvas px-3 py-2.5 font-inter-semibold text-base text-text-primary"
          />

          {error ? (
            <InlineError message={error} className="mt-3" onDismiss={() => setError(null)} />
          ) : null}

          <View className="mt-4 flex-row gap-2">
            <Pressable
              onPress={() => {
                setError(null);
                setStep("explain");
              }}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel="Back to account deletion details"
              className={cn(
                "flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 active:opacity-80",
                deleting && "opacity-60",
              )}
            >
              <Text className="font-inter-semibold text-sm text-text-secondary">Back</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleDelete()}
              disabled={!canDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete account permanently"
              accessibilityState={{ disabled: !canDelete }}
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl bg-error px-4 py-2.5 active:opacity-80",
                !canDelete && "opacity-50",
              )}
            >
              {deleting ? (
                <ActivityIndicator size="small" color={keepwellTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-sm text-white">Delete permanently</Text>
              )}
            </Pressable>
          </View>
          <Text className="mt-2 text-center font-inter-regular text-[11px] text-text-secondary">
            Type {DELETE_ACCOUNT_CONFIRM_WORD} in capital letters to enable the delete button.
          </Text>
        </View>
      )}
    </FormSheetModal>
  );
}
