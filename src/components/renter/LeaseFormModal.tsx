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
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  buildLeaseDraft,
  validateLeaseDraft,
  type LeaseDraftInput,
  type LeasePayload,
} from "@/lib/renterCareRules";
import { hearthTokens } from "@/theme/tokens";
import type { LeaseProfileRow } from "@/types/contracts";

export type LeaseFormModalProps = {
  visible: boolean;
  /** Existing lease when editing; null to add a lease. */
  lease: LeaseProfileRow | null;
  onClose: () => void;
  onSubmit: (payload: LeasePayload, leaseId: string | null) => Promise<void>;
  onDelete?: (lease: LeaseProfileRow) => Promise<void>;
};

/** Add / Edit lease profile bottom-sheet modal (More → Lease & Condition Log). */
export function LeaseFormModal({ visible, lease, onClose, onSubmit, onDelete }: LeaseFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<LeaseDraftInput>(() => buildLeaseDraft(lease));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildLeaseDraft(lease));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, lease?.id, lease?.updated_at]);

  const update = <K extends keyof LeaseDraftInput>(key: K, value: LeaseDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateLeaseDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, lease?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save this lease.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!lease || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(lease);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this lease.",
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
          accessibilityLabel="Close lease form"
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
              {lease ? "Edit lease" : "Add lease"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close lease form"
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
              label="Property label (optional)"
              value={draft.propertyLabel}
              onChangeText={(value) => update("propertyLabel", value)}
              placeholder="e.g. 123 Main St, Apt 4"
              editable={!busy}
            />

            <Text className="mt-5 font-inter-semibold text-base text-text-primary">
              Landlord contact
            </Text>
            <QuickTextField
              label="Landlord name (optional)"
              value={draft.landlordName}
              onChangeText={(value) => update("landlordName", value)}
              placeholder="e.g. Jordan Smith"
              editable={!busy}
            />
            <QuickTextField
              label="Landlord phone (optional)"
              value={draft.landlordPhone}
              onChangeText={(value) => update("landlordPhone", value)}
              placeholder="e.g. 604-555-0100"
              keyboardType="phone-pad"
              editable={!busy}
            />
            <QuickTextField
              label="Landlord email (optional)"
              value={draft.landlordEmail}
              onChangeText={(value) => update("landlordEmail", value)}
              placeholder="e.g. landlord@example.com"
              autoCapitalize="none"
              editable={!busy}
            />

            <Text className="mt-5 font-inter-semibold text-base text-text-primary">
              Lease &amp; key dates
            </Text>
            <CalendarDateField
              label="Lease start (optional)"
              value={draft.leaseStart}
              onChange={(iso) => update("leaseStart", iso)}
              placeholder="Pick the lease start date"
              disabled={busy}
            />
            <CalendarDateField
              label="Lease end (optional)"
              value={draft.leaseEnd}
              onChange={(iso) => update("leaseEnd", iso)}
              placeholder="Pick the lease end date"
              disabled={busy}
            />
            <QuickTextField
              label="Notice days before lease end"
              value={draft.noticeDaysBefore}
              onChangeText={(value) => update("noticeDaysBefore", value)}
              placeholder="60"
              keyboardType="number-pad"
              editable={!busy}
            />
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Used to calculate your notice-to-vacate deadline (lease end minus these days).
            </Text>
            <QuickTextField
              label="Deposit amount (optional)"
              value={draft.depositAmount}
              onChangeText={(value) => update("depositAmount", value)}
              placeholder="e.g. 1200.00"
              keyboardType="decimal-pad"
              editable={!busy}
            />
            <CalendarDateField
              label="Renter's insurance renewal (optional)"
              value={draft.insuranceRenewalDate}
              onChange={(iso) => update("insuranceRenewalDate", iso)}
              placeholder="Pick the insurance renewal date"
              disabled={busy}
            />
            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="Utilities, parking, pet deposit, etc."
              multiline
              editable={!busy}
            />

            <QuickSaveButton
              label={lease ? "Save changes" : "Add lease"}
              saving={saving}
              onPress={handleSubmit}
            />

            {lease && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="flex-1 font-inter-medium text-xs text-error">
                    Delete this lease? Condition logs stay, unlinked.
                  </Text>
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Keep lease"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm delete lease"
                    className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-white">
                      {deleting ? "Deleting…" : "Delete"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete lease"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete lease</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

