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

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  CONTACT_RELATIONSHIP_OPTIONS,
  buildContactDraft,
  validateContactDraft,
  type ContactDraftInput,
  type ContactPayload,
} from "@/lib/contactRules";
import { hearthTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

export type ContactFormModalProps = {
  visible: boolean;
  /** Existing contact when editing; null to add a contact. */
  contact: ContactRow | null;
  onClose: () => void;
  onSubmit: (payload: ContactPayload, contactId: string | null) => Promise<void>;
  onDelete?: (contact: ContactRow) => Promise<void>;
};

/**
 * Add / Edit contact bottom-sheet (v1.4): name*, relationship chips, phone,
 * email, address, social handles, notes, Favorite toggle (pins to the top of
 * Contacts), two-step delete.
 */
export function ContactFormModal({
  visible,
  contact,
  onClose,
  onSubmit,
  onDelete,
}: ContactFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<ContactDraftInput>(() => buildContactDraft(contact));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildContactDraft(contact));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, contact?.id, contact?.updated_at]);

  const update = <K extends keyof ContactDraftInput>(key: K, value: ContactDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateContactDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, contact?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this contact.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!contact || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(contact);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this contact.",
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
          accessibilityLabel="Close contact form"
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
              {contact ? "Edit contact" : "Add contact"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close contact form"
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
              label="Full name"
              value={draft.fullName}
              onChangeText={(value) => update("fullName", value)}
              placeholder="e.g. Jordan Lee"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Relationship"
              options={CONTACT_RELATIONSHIP_OPTIONS}
              value={draft.relationship}
              onChange={(value) => update("relationship", value)}
              disabled={busy}
            />

            <View className="mt-1">
              <QuickTextField
                label="Phone (optional)"
                value={draft.phone}
                onChangeText={(value) => update("phone", value)}
                placeholder="e.g. (555) 123-4567"
                keyboardType="phone-pad"
                editable={!busy}
              />
            </View>

            <QuickTextField
              label="Email (optional)"
              value={draft.email}
              onChangeText={(value) => update("email", value)}
              placeholder="e.g. jordan@example.com"
              autoCapitalize="none"
              editable={!busy}
            />

            <QuickTextField
              label="Address (optional)"
              value={draft.address}
              onChangeText={(value) => update("address", value)}
              placeholder="Street, city"
              multiline
              editable={!busy}
            />

            <QuickTextField
              label="Social handles (optional)"
              value={draft.socialHandles}
              onChangeText={(value) => update("socialHandles", value)}
              placeholder="e.g. @jordan on Instagram"
              autoCapitalize="none"
              editable={!busy}
            />

            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="How you know them, best time to call…"
              multiline
              editable={!busy}
            />

            <QuickToggleRow
              label="Favorite"
              description="Pins this contact to the top of Contacts."
              value={draft.isFavorite}
              onChange={(value) => update("isFavorite", value)}
              disabled={busy}
            />


            <QuickSaveButton
              label={contact ? "Save changes" : "Add contact"}
              saving={saving}
              onPress={handleSubmit}
            />

            {contact && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="font-inter-medium text-xs text-error">
                    Delete this contact? This cannot be undone.
                  </Text>
                  <View className="mt-2 flex-row items-center justify-end gap-2">
                    <Pressable
                      onPress={() => setConfirmDelete(false)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Keep contact"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDelete()}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm delete contact"
                      className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-white">
                        {deleting ? "Deleting…" : "Delete contact"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete contact"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete contact</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

