import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { CalendarDateField, FormSheetModal, InlineError } from "@/components/ui";
import { useContacts } from "@/context/ContactsContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import {
  formatMaintenanceContactMeta,
  pickMaintenanceContacts,
  type MaintenanceContactOption,
} from "@/lib/maintenanceContactRules";
import {
  buildLeaseDraft,
  buildLeasePropertyPrefill,
  getLandlordContactDefaults,
  validateLeaseDraft,
  type LeaseDraftInput,
  type LeasePayload,
} from "@/lib/renterCareRules";
import { keepwellTokens } from "@/theme/tokens";
import type { LeaseProfileRow } from "@/types/contracts";

export type LeaseFormProps = {
  /** Existing lease when editing; null to add a lease. */
  lease: LeaseProfileRow | null;
  /** Called after a successful save / delete (closes the owning sheet). */
  onClose: () => void;
  onSubmit: (payload: LeasePayload, leaseId: string | null) => Promise<void>;
  onDelete?: (lease: LeaseProfileRow) => Promise<void>;
};

type LeaseProfileLike = Parameters<typeof buildLeasePropertyPrefill>[0];
type ContactsLike = Parameters<typeof getLandlordContactDefaults>[0];

/**
 * v1.7.0: prefill a NEW lease from Profile (property name) and the first
 * landlord Contact. Editing an existing lease never overwrites.
 */
function buildInitialLeaseDraft(
  lease: LeaseProfileRow | null,
  profile: LeaseProfileLike,
  contacts: ContactsLike,
): LeaseDraftInput {
  const next = buildLeaseDraft(lease);
  if (lease) return next;
  const propertyPrefill = buildLeasePropertyPrefill(profile);
  if (next.propertyLabel.trim().length === 0 && propertyPrefill.length > 0) {
    next.propertyLabel = propertyPrefill;
  }
  const landlordDefaults = getLandlordContactDefaults(contacts);
  if (landlordDefaults) {
    if (next.landlordName.trim().length === 0) next.landlordName = landlordDefaults.landlordName;
    if (next.landlordPhone.trim().length === 0) {
      next.landlordPhone = landlordDefaults.landlordPhone;
    }
    if (next.landlordEmail.trim().length === 0) {
      next.landlordEmail = landlordDefaults.landlordEmail;
    }
  }
  return next;
}

/**
 * Lease form fields (v1.8.0 extracted from the modal): shared by the Add / Edit
 * lease sheet and the Lease & Condition Log Context Button modal. The landlord
 * contact picker expands inline under its pill (v1.8.0) instead of stacking a
 * second overlay/modal on top of the sheet.
 */
export function LeaseForm({ lease, onClose, onSubmit, onDelete }: LeaseFormProps) {
  const { contacts } = useContacts();
  const { profile } = useSafety();
  const contactOptions = useMemo(() => pickMaintenanceContacts(contacts), [contacts]);
  const [draft, setDraft] = useState<LeaseDraftInput>(() =>
    buildInitialLeaseDraft(lease, profile, contacts),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);

  const handlePickContact = (option: MaintenanceContactOption) => {
    setDraft((current) => ({
      ...current,
      landlordName: option.fullName,
      landlordPhone: option.phone ?? "",
      landlordEmail: option.email ?? "",
    }));
    setError(null);
    setContactPickerOpen(false);
  };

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
    <>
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
      <View className="mt-2">
        <Pressable
          onPress={() => setContactPickerOpen((open) => !open)}
          disabled={busy || contactOptions.length === 0}
          accessibilityRole="button"
          accessibilityLabel="Choose a landlord contact"
          accessibilityState={{ expanded: contactPickerOpen }}
          className={cn(
            "flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
            (busy || contactOptions.length === 0) && "opacity-50",
          )}
        >
          <Ionicons name="people-outline" size={14} color={keepwellTokens.colors.primary} />
          <Text className="ml-1.5 font-inter-semibold text-xs text-primary">
            {contactPickerOpen ? "Hide Contacts" : "Choose from Contacts"}
          </Text>
        </Pressable>

        {contactPickerOpen ? (
          <View className="mt-2 overflow-hidden rounded-xl border border-border bg-surface">
            {contactOptions.map((option, index) => (
              <Pressable
                key={option.id}
                onPress={() => handlePickContact(option)}
                accessibilityRole="button"
                accessibilityLabel={`Use ${option.fullName}`}
                className={cn(
                  "flex-row items-center px-3 py-2.5 active:opacity-70",
                  index > 0 && "border-t border-border",
                )}
              >
                <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
                  <Text className="font-inter-semibold text-xs text-primary">
                    {option.initials}
                  </Text>
                </View>
                <View className="flex-1 pr-2">
                  <View className="flex-row items-center">
                    <Text
                      className="font-inter-semibold text-sm text-text-primary"
                      numberOfLines={1}
                    >
                      {option.fullName}
                    </Text>
                    {option.isFavorite ? (
                      <Ionicons
                        name="star"
                        size={12}
                        color={keepwellTokens.colors.primary}
                        style={{ marginLeft: 6 }}
                      />
                    ) : null}
                  </View>
                  <Text
                    className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                    numberOfLines={1}
                  >
                    {formatMaintenanceContactMeta(option)}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={keepwellTokens.colors.textSecondary}
                />
              </Pressable>
            ))}
          </View>
        ) : null}

        {contactOptions.length === 0 ? (
          <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
            Save your landlord in More &gt; Contacts to pick them here.
          </Text>
        ) : null}
      </View>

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
    </>
  );
}

export type LeaseFormModalProps = LeaseFormProps & {
  visible: boolean;
};

/** Add / Edit lease profile bottom-sheet modal (More → Lease & Condition Log). */
export function LeaseFormModal({ visible, lease, onClose, onSubmit, onDelete }: LeaseFormModalProps) {
  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={lease ? "Edit lease" : "Add lease"}
      closeLabel="Close lease form"
    >
      {visible ? (
        <LeaseForm lease={lease} onClose={onClose} onSubmit={onSubmit} onDelete={onDelete} />
      ) : null}
    </FormSheetModal>
  );
}
