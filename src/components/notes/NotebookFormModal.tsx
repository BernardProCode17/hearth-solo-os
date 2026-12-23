import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  buildNotebookDraft,
  NOTEBOOK_COLOR_OPTIONS,
  validateNotebookDraft,
  type NotebookDraftInput,
  type NotebookPayload,
} from "@/lib/noteRules";
import { hearthTokens } from "@/theme/tokens";
import type { NotebookRow } from "@/types/contracts";

export type NotebookFormModalProps = {
  visible: boolean;
  /** Existing notebook when editing; null to create a new notebook. */
  notebook: NotebookRow | null;
  onClose: () => void;
  onSubmit: (payload: NotebookPayload, notebookId: string | null) => Promise<void>;
  onDelete?: (notebook: NotebookRow) => Promise<void>;
};

/**
 * Create / rename / recolour / delete a notebook bottom-sheet (Notes, v1.3.1).
 * Deleting a notebook keeps its notes — they become standalone Single Notes.
 */
export function NotebookFormModal({
  visible,
  notebook,
  onClose,
  onSubmit,
  onDelete,
}: NotebookFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<NotebookDraftInput>(() => buildNotebookDraft(notebook));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildNotebookDraft(notebook));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, notebook?.id, notebook?.updated_at]);

  const busy = saving || deleting;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateNotebookDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, notebook?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this notebook.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!notebook || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(notebook);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this notebook.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={MODAL_KAV_BEHAVIOR}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close notebook form"
          className="absolute inset-0"
        />
        <View
          className="max-h-[90%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              {notebook ? "Edit notebook" : "New notebook"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close notebook form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <QuickTextField
              label="Notebook name"
              value={draft.title}
              onChangeText={(value) => {
                setDraft((current) => ({ ...current, title: value }));
                setError(null);
              }}
              placeholder="e.g. Recipes, Lease, Pet care"
              required
              editable={!busy}
            />

            <View className="mt-1">
              <Text className="mb-1.5 font-inter-medium text-sm text-text-secondary">Colour</Text>
              <View className="flex-row flex-wrap gap-2">
                {NOTEBOOK_COLOR_OPTIONS.map((option) => {
                  const selected = draft.color === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setDraft((current) => ({ ...current, color: option.value }));
                        setError(null);
                      }}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Colour ${option.label}`}
                      className={cn(
                        "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                        busy && "opacity-60",
                      )}
                    >
                      <View
                        className="mr-1.5 h-3 w-3 rounded-full"
                        style={{ backgroundColor: option.hex }}
                      />
                      <Text
                        className={cn(
                          "font-inter-semibold text-sm",
                          selected ? "text-primary" : "text-text-secondary",
                        )}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>


            <QuickSaveButton
              label={notebook ? "Save changes" : "Create notebook"}
              saving={saving}
              onPress={handleSubmit}
            />

            {notebook && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="font-inter-medium text-xs text-error">
                    Delete this notebook? Its notes will be kept as single notes.
                  </Text>
                  <View className="mt-2 flex-row items-center justify-end gap-2">
                    <Pressable
                      onPress={() => setConfirmDelete(false)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Keep notebook"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDelete()}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm delete notebook"
                      className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-white">
                        {deleting ? "Deleting…" : "Delete notebook"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete notebook"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete notebook</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

