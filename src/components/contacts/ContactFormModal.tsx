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
import { DropdownField } from "@/components/settings/DropdownField";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  CONTACT_RELATIONSHIP_OPTIONS,
  MAX_CONTACT_SOCIAL_LINKS,
  SOCIAL_PLATFORM_OPTIONS,
  buildContactDraft,
  createSocialLink,
  validateContactDraft,
  type ContactDraftInput,
  type ContactPayload,
} from "@/lib/contactRules";
import { COUNTRY_OPTIONS } from "@/lib/regionalTypes";
import { keepwellTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

/** Country dropdown: blank = not set, then the shared regional country list. */
const CONTACT_COUNTRY_OPTIONS = [{ value: "", label: "Not set" }, ...COUNTRY_OPTIONS];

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

  const updateSocialLink = (id: string, patch: { platform?: string; value?: string }) => {
    setDraft((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((link) =>
        link.id === id ? { ...link, ...patch } : link,
      ),
    }));
    setError(null);
  };

  const addSocialLink = () => {
    setDraft((current) => {
      if (current.socialLinks.length >= MAX_CONTACT_SOCIAL_LINKS) return current;
      return { ...current, socialLinks: [...current.socialLinks, createSocialLink()] };
    });
    setError(null);
  };

  const removeSocialLink = (id: string) => {
    setDraft((current) => ({
      ...current,
      socialLinks: current.socialLinks.filter((link) => link.id !== id),
    }));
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
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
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

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Address (optional)
            </Text>
            <QuickTextField
              label="Street address"
              value={draft.address}
              onChangeText={(value) => update("address", value)}
              placeholder="e.g. 123 Main St"
              editable={!busy}
            />
            <QuickTextField
              label="Unit"
              value={draft.addressUnit}
              onChangeText={(value) => update("addressUnit", value)}
              placeholder="e.g. Apt 5"
              editable={!busy}
            />
            <QuickTextField
              label="City"
              value={draft.city}
              onChangeText={(value) => update("city", value)}
              placeholder="e.g. Vancouver"
              editable={!busy}
            />
            <QuickTextField
              label="Province / state / region"
              value={draft.region}
              onChangeText={(value) => update("region", value)}
              placeholder="e.g. BC or California"
              editable={!busy}
            />
            <QuickTextField
              label="Postal code"
              value={draft.postalCode}
              onChangeText={(value) => update("postalCode", value)}
              placeholder="e.g. V6B 1A1"
              editable={!busy}
            />
            <View className="mt-3">
              <DropdownField
                label="Country"
                value={draft.countryCode}
                options={CONTACT_COUNTRY_OPTIONS}
                onChange={(value) => update("countryCode", value)}
                placeholder="Not set"
                presentation="inline"
                disabled={busy}
              />
            </View>

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Social handles (optional)
            </Text>
            {draft.socialLinks.length === 0 ? (
              <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                Add Instagram, Facebook, X, LinkedIn, TikTok, a website, or any other handle.
              </Text>
            ) : null}
            {draft.socialLinks.map((link, index) => (
              <View
                key={link.id}
                className="mt-2 rounded-xl border border-border bg-surface-secondary px-3 py-2"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-inter-medium text-xs text-text-secondary">
                    Social link {index + 1}
                  </Text>
                  <Pressable
                    onPress={() => removeSocialLink(link.id)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove social link ${index + 1}`}
                    hitSlop={8}
                    className="active:opacity-70"
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={keepwellTokens.colors.textSecondary}
                    />
                  </Pressable>
                </View>
                <DropdownField
                  label="Platform"
                  value={link.platform}
                  options={SOCIAL_PLATFORM_OPTIONS}
                  onChange={(value) => updateSocialLink(link.id, { platform: value })}
                  presentation="inline"
                  disabled={busy}
                />
                <QuickTextField
                  label="Handle or link"
                  value={link.value}
                  onChangeText={(value) => updateSocialLink(link.id, { value })}
                  placeholder="e.g. @jordan or jordan.dev"
                  autoCapitalize="none"
                  editable={!busy}
                />
              </View>
            ))}
            {draft.socialLinks.length < MAX_CONTACT_SOCIAL_LINKS ? (
              <Pressable
                onPress={addSocialLink}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Add social link"
                className="mt-2 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80"
              >
                <Ionicons name="add" size={16} color={keepwellTokens.colors.primary} />
                <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                  Add social link
                </Text>
              </Pressable>
            ) : null}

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

