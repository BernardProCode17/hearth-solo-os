import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { MaintenancePhotoThumb } from "@/components/renter/MaintenancePhotoThumb";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useContacts } from "@/context/ContactsContext";
import { cn } from "@/lib/cn";
import {
  formatMaintenanceContactMeta,
  pickMaintenanceContacts,
  type MaintenanceContactOption,
} from "@/lib/maintenanceContactRules";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { getImageExtensionForMime, inferImageMimeType } from "@/lib/privateImage";
import {
  getMaintenanceEmailErrorMessage,
  sendMaintenanceEmail,
  type MaintenanceEmailAttachment,
} from "@/lib/maintenanceEmail";
import {
  buildMaintenanceAttachmentName,
  buildMaintenanceContactText,
  buildMaintenanceEmail,
  getMaintenanceEmailStatusNotice,
  getMaintenanceEmailUnavailableMessage,
  resolveMaintenanceRecipient,
} from "@/lib/maintenanceEmailRules";
import {
  buildMaintenanceDraft,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_PRIORITY_OPTIONS,
  MAINTENANCE_STATUS_OPTIONS,
  validateMaintenanceDraft,
  type MaintenanceDraftInput,
  type MaintenancePayload,
} from "@/lib/renterCareRules";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import { MAX_MAINTENANCE_PHOTOS, validateVaultFile } from "@/lib/vaultRules";
import { removeVaultFile, removeVaultFiles, uploadVaultFile } from "@/lib/vaultStorage";
import { useThemeColors } from "@/context/ThemeContext";
import type { IsoDate, MaintenanceRequestRow } from "@/types/contracts";

const CATEGORY_OPTIONS: { value: MaintenanceDraftInput["category"]; label: string }[] = [
  { value: "", label: "None" },
  ...MAINTENANCE_CATEGORY_OPTIONS,
];

type PickedPhoto = {
  uri: string;
  name: string;
  mimeType: string | null;
  size: number | null;
};

export type MaintenanceRequestLandlordInfo = {
  email: string | null;
  name: string | null;
  propertyLabel: string | null;
  /** Unit / apartment from the profile, rendered as "Unit …" in the email. */
  unitLabel?: string | null;
  /** Street address from the profile (email property line). */
  propertyAddress?: string | null;
  /** City from the profile (email property line). */
  cityLabel?: string | null;
};

export type MaintenanceRequestSenderInfo = {
  name: string | null;
  email: string | null;
  phone: string | null;
};

export type MaintenanceRequestFormModalProps = {
  visible: boolean;
  /** Existing request when editing; null to add a new one. */
  request: MaintenanceRequestRow | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: MaintenancePayload, requestId: string | null) => Promise<void>;
  onDelete?: (request: MaintenanceRequestRow) => Promise<void>;
  /** Active lease landlord info used to pre-fill the email recipient. */
  landlord?: MaintenanceRequestLandlordInfo | null;
  /** Profile details appended to the email signature. */
  sender?: MaintenanceRequestSenderInfo | null;
};

/**
 * Add / Edit maintenance request bottom-sheet modal (More → Maintenance,
 * v1.5 UI 3): existing fields plus up to 6 photos stored ONLY in the private
 * `vault` bucket under `<uid>/maintenance/` (6-MIME / 20 MB allowlist, signed
 * URLs only). New photos upload on save (compensated on failure); photos
 * removed while editing are deleted best-effort after the row update succeeds.
 */
export function MaintenanceRequestFormModal({
  visible,
  request,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
  landlord,
  sender,
}: MaintenanceRequestFormModalProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { user } = useAuth();
  const [draft, setDraft] = useState<MaintenanceDraftInput>(() =>
    buildMaintenanceDraft(request, todayIso),
  );
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<MaintenanceContactOption | null>(null);
  const { contacts } = useContacts();
  const contactOptions = useMemo(() => pickMaintenanceContacts(contacts), [contacts]);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildMaintenanceDraft(request, todayIso));
    setPickedPhotos([]);
    setRemovedPaths([]);
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
    setEmailing(false);
    setEmailNotice(null);
    setContactPickerOpen(false);
    setSelectedContact(null);
  }, [visible, request?.id, request?.updated_at, todayIso]);

  const update = <K extends keyof MaintenanceDraftInput>(
    key: K,
    value: MaintenanceDraftInput[K],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
    setEmailNotice(null);
  };

  const handleLandlordContactChange = (value: string) => {
    update("landlordContact", value);
    if (selectedContact) setSelectedContact(null);
  };

  const handlePickContact = (option: MaintenanceContactOption) => {
    setSelectedContact(option);
    setDraft((current) => ({
      ...current,
      landlordContact: buildMaintenanceContactText({
        name: option.fullName,
        phone: option.phone,
        email: option.email,
      }),
    }));
    setContactPickerOpen(false);
    setError(null);
    setEmailNotice(null);
  };

  const handleClearContact = () => {
    setSelectedContact(null);
    setEmailNotice(null);
  };

  const busy = saving || deleting;
  const keptPaths = draft.photoPaths.filter((path) => !removedPaths.includes(path));
  const totalPhotos = keptPaths.length + pickedPhotos.length;

  // Email readiness mirrors the required-field validation (title + valid dates/cost).
  const emailValidation = validateMaintenanceDraft({ ...draft, photoPaths: keptPaths }, todayIso);
  const emailReady = emailValidation.ok;
  const emailRecipient = resolveMaintenanceRecipient({
    selectedContactEmail: selectedContact?.email ?? null,
    leaseLandlordEmail: landlord?.email ?? null,
    landlordContact: draft.landlordContact,
  });

  const handlePickPhotos = async () => {
    if (busy) return;
    setError(null);
    const remaining = MAX_MAINTENANCE_PHOTOS - totalPhotos;
    if (remaining <= 0) {
      setError(`Keep up to ${MAX_MAINTENANCE_PHOTOS} photos per request.`);
      return;
    }
    try {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError("Allow photo access in your device settings to attach maintenance photos.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
      if (result.canceled) return;
      const next: PickedPhoto[] = [];
      let rejected: string | null = null;
      for (const asset of result.assets) {
        const mimeType =
          inferImageMimeType({ mimeType: asset.mimeType, fileName: asset.fileName ?? asset.uri }) ??
          "image/jpeg";
        const check = validateVaultFile({ mimeType, size: asset.fileSize ?? null });
        if (!check.ok) {
          rejected = rejected ?? check.error;
          continue;
        }
        const extension = getImageExtensionForMime(check.mimeType);
        next.push({
          uri: asset.uri,
          name: asset.fileName ?? `maintenance-photo-${Date.now()}.${extension}`,
          mimeType: check.mimeType,
          size: asset.fileSize ?? null,
        });
      }
      if (next.length > 0) {
        setPickedPhotos((current) => [...current, ...next].slice(0, MAX_MAINTENANCE_PHOTOS));
      }
      if (rejected) setError(rejected);
    } catch {
      setError("Could not open your photo library. Please try again.");
    }
  };

  const handleRemoveExisting = (path: string) => {
    if (busy) return;
    setRemovedPaths((current) => (current.includes(path) ? current : [...current, path]));
    setError(null);
  };

  const handleRemovePicked = (index: number) => {
    if (busy) return;
    setPickedPhotos((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setError(null);
  };

  const handleSubmit = async () => {
    if (busy) return;
    if (totalPhotos > MAX_MAINTENANCE_PHOTOS) {
      setError(`Keep up to ${MAX_MAINTENANCE_PHOTOS} photos per request.`);
      return;
    }
    const validated = validateMaintenanceDraft({ ...draft, photoPaths: keptPaths }, todayIso);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    const uploadedPaths: string[] = [];
    try {
      if (pickedPhotos.length > 0) {
        if (!user) throw new Error("Sign in to upload maintenance photos.");
        for (const photo of pickedPhotos) {
          const uploaded = await uploadVaultFile(user.id, photo, { folder: "maintenance" });
          uploadedPaths.push(uploaded.storage_path);
        }
      }
      const payload: MaintenancePayload = {
        ...validated.payload,
        photo_paths: [...keptPaths, ...uploadedPaths],
      };
      await onSubmit(payload, request?.id ?? null);
      // Photos removed while editing: delete best-effort after the row saved.
      for (const path of removedPaths) {
        invalidateSignedUrl(path);
        void removeVaultFile(path).catch(() => undefined);
      }
      onClose();
    } catch (submitError) {
      if (uploadedPaths.length > 0) void removeVaultFiles(uploadedPaths).catch(() => undefined);
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this request.",
      );
    } finally {
      setSaving(false);
    }
  };

  /**
   * Hand the request to the device mail client. Reads the current form state
   * only - the draft, picked photos, and removed paths stay exactly as they
   * are after the composer opens, sends, or is cancelled (nothing is reset).
   */
  const handleSendEmail = async () => {
    if (busy || emailing) return;
    const validated = validateMaintenanceDraft({ ...draft, photoPaths: keptPaths }, todayIso);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setError(null);
    setEmailNotice(null);
    setEmailing(true);
    try {
      const payload = validated.payload;
      const attachments: MaintenanceEmailAttachment[] = [
        ...keptPaths.map((path) => ({ kind: "vault" as const, path })),
        ...pickedPhotos.map((photo) => ({ kind: "local" as const, uri: photo.uri })),
      ];
      const content = buildMaintenanceEmail(payload, {
        selectedContactEmail: selectedContact?.email ?? null,
        leaseLandlordEmail: landlord?.email ?? null,
        landlordContact: draft.landlordContact,
        propertyLabel: landlord?.propertyLabel ?? null,
        propertyAddress: landlord?.propertyAddress ?? null,
        unitLabel: landlord?.unitLabel ?? null,
        cityLabel: landlord?.cityLabel ?? null,
        landlordName: selectedContact?.fullName ?? landlord?.name ?? null,
        senderName: sender?.name ?? null,
        senderEmail: sender?.email ?? null,
        senderPhone: sender?.phone ?? null,
        photoCount: attachments.length,
        photoNames: [
          ...keptPaths.map((path, index) => buildMaintenanceAttachmentName(path, index)),
          ...pickedPhotos.map((photo, index) => {
            const trimmed = photo.name.trim();
            return trimmed.length > 0 ? trimmed : `maintenance-photo-${keptPaths.length + index + 1}`;
          }),
        ],
      });
      const result = await sendMaintenanceEmail(content, attachments);
      if (!result.ok) {
        Alert.alert("No email app available", getMaintenanceEmailUnavailableMessage());
        return;
      }
      const notice = getMaintenanceEmailStatusNotice(result.status);
      setEmailNotice(result.warning ? `${notice} ${result.warning}` : notice);
    } catch (emailError) {
      setError(getMaintenanceEmailErrorMessage(emailError));
    } finally {
      setEmailing(false);
    }
  };

  const handleDelete = async () => {
    if (!request || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(request);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this request.",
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
          accessibilityLabel="Close maintenance request form"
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
              {request ? "Edit request" : "New maintenance request"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close maintenance request form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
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
              label="Request title"
              value={draft.title}
              onChangeText={(value) => update("title", value)}
              placeholder="e.g. Kitchen sink leaking"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Category"
              options={CATEGORY_OPTIONS}
              value={draft.category}
              onChange={(value) => update("category", value)}
              disabled={busy}
            />

            <OptionChipGroup
              label="Priority"
              options={MAINTENANCE_PRIORITY_OPTIONS}
              value={draft.priority}
              onChange={(value) => update("priority", value)}
              disabled={busy}
            />

            <OptionChipGroup
              label="Status"
              options={MAINTENANCE_STATUS_OPTIONS}
              value={draft.status}
              onChange={(value) => update("status", value)}
              disabled={busy}
            />

            <QuickTextField
              label="Room / location (optional)"
              value={draft.locationRoom}
              onChangeText={(value) => update("locationRoom", value)}
              placeholder="e.g. Kitchen, bathroom"
              editable={!busy}
            />

            <QuickTextField
              label="Description (optional)"
              value={draft.description}
              onChangeText={(value) => update("description", value)}
              placeholder="What's wrong, when it started, access notes"
              multiline
              editable={!busy}
            />

            <QuickTextField
              label="Landlord contact (optional)"
              value={draft.landlordContact}
              onChangeText={handleLandlordContactChange}
              placeholder="Name, phone, or email"
              editable={!busy}
            />
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={() => setContactPickerOpen(true)}
                disabled={busy || contactOptions.length === 0}
                accessibilityRole="button"
                accessibilityLabel="Choose a landlord or maintenance contact"
                className={cn(
                  "flex-row items-center rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
                  (busy || contactOptions.length === 0) && "opacity-50",
                )}
              >
                <Ionicons name="people-outline" size={14} color={colors.primary} />
                <Text className="ml-1.5 font-inter-semibold text-xs text-primary">
                  Choose from Contacts
                </Text>
              </Pressable>
              {selectedContact ? (
                <View className="flex-row items-center rounded-full border border-primary bg-primary-soft px-3 py-1.5">
                  <Text className="font-inter-semibold text-xs text-primary">
                    {selectedContact.fullName}
                  </Text>
                  <Pressable
                    onPress={handleClearContact}
                    accessibilityRole="button"
                    accessibilityLabel="Clear selected contact"
                    hitSlop={8}
                    className="ml-2 active:opacity-70"
                  >
                    <Ionicons name="close-circle" size={15} color={colors.primary} />
                  </Pressable>
                </View>
              ) : null}
            </View>
            {contactOptions.length === 0 ? (
              <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                Save your landlord in More &gt; Contacts to pick them here.
              </Text>
            ) : null}

            <CalendarDateField
              label="Submitted date (optional)"
              value={draft.submittedDate}
              onChange={(iso) => update("submittedDate", iso)}
              placeholder="Pick the submitted date"
              disabled={busy}
            />

            <CalendarDateField
              label="Scheduled visit date (optional)"
              value={draft.scheduledDate}
              onChange={(iso) => update("scheduledDate", iso)}
              placeholder="Pick the scheduled date"
              disabled={busy}
            />

            <CalendarDateField
              label="Resolved date (optional)"
              value={draft.resolvedDate}
              onChange={(iso) => update("resolvedDate", iso)}
              placeholder="Pick the resolved date"
              disabled={busy}
              helperText="Setting status to Resolved with this blank stamps today."
            />

            <QuickTextField
              label="Cost estimate (optional)"
              value={draft.costEstimate}
              onChangeText={(value) => update("costEstimate", value)}
              placeholder="e.g. 150.00"
              keyboardType="decimal-pad"
              editable={!busy}
            />

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Photos (optional)
            </Text>
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Up to {MAX_MAINTENANCE_PHOTOS} photos ({totalPhotos}/{MAX_MAINTENANCE_PHOTOS}) — stored
              privately in your Vault and shown through short-lived signed links.
            </Text>
            {totalPhotos > 0 ? (
              <View className="mt-2 flex-row flex-wrap gap-3">
                {keptPaths.map((path) => (
                  <MaintenancePhotoThumb
                    key={path}
                    photoPath={path}
                    size={72}
                    onRemove={() => handleRemoveExisting(path)}
                  />
                ))}
                {pickedPhotos.map((photo, index) => (
                  <View key={`${photo.uri}-${index}`} style={{ width: 72, height: 72 }}>
                    <Image
                      source={{ uri: photo.uri }}
                      style={{ width: 72, height: 72 }}
                      resizeMode="cover"
                      className="rounded-xl border border-border"
                      accessibilityLabel="Selected maintenance photo"
                    />
                    <Pressable
                      onPress={() => handleRemovePicked(index)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Remove selected photo"
                      hitSlop={8}
                      className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                      style={{ position: "absolute", right: -6, top: -6 }}
                    >
                      <Text className="font-inter-bold text-xs text-error">×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            <Pressable
              onPress={() => void handlePickPhotos()}
              disabled={busy || totalPhotos >= MAX_MAINTENANCE_PHOTOS}
              accessibilityRole="button"
              accessibilityLabel="Add maintenance photo"
              className={cn(
                "mt-3 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
                (busy || totalPhotos >= MAX_MAINTENANCE_PHOTOS) && "opacity-50",
              )}
            >
              <Ionicons name="image-outline" size={15} color={colors.primary} />
              <Text className="ml-1 font-inter-semibold text-sm text-primary">Add photo</Text>
            </Pressable>

            <QuickSaveButton
              label={request ? "Save changes" : "Add request"}
              saving={saving}
              onPress={handleSubmit}
            />

            <Pressable
              onPress={() => void handleSendEmail()}
              disabled={!emailReady || busy || emailing}
              accessibilityRole="button"
              accessibilityLabel="Send request by email"
              accessibilityHint={
                emailReady
                  ? "Opens your mail app with this request filled in"
                  : "Add a request title first"
              }
              accessibilityState={{ disabled: !emailReady || busy || emailing }}
              className={cn(
                "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-3 active:opacity-80",
                (!emailReady || busy || emailing) && "opacity-60",
              )}
            >
              {emailing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="mail-outline" size={16} color={colors.primary} />
                  <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                    Send request by email
                  </Text>
                </>
              )}
            </Pressable>
            <Text className="mt-1.5 text-center font-inter-regular text-xs text-text-secondary">
              {!emailReady
                ? "Add a request title to email this request."
                : emailRecipient
                  ? `To: ${emailRecipient}`
                  : "No landlord email saved - add a recipient in your mail app."}
            </Text>
            {emailNotice ? (
              <Text className="mt-1.5 text-center font-inter-medium text-xs text-success">
                {emailNotice}
              </Text>
            ) : null}

            {request && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="flex-1 font-inter-medium text-xs text-error">
                    Delete this request?
                  </Text>
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Keep request"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm delete request"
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
                  accessibilityLabel="Delete request"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete request</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>

        {contactPickerOpen ? (
          <View
            className="absolute inset-0 justify-end"
            style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
          >
            <Pressable
              onPress={() => setContactPickerOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close contact picker"
              className="absolute inset-0"
            />
            <View
              className="max-h-[75%] overflow-hidden rounded-t-3xl bg-surface"
              style={{ paddingBottom: insets.bottom + 12 }}
            >
              <View className="items-center pt-2.5">
                <View className="h-1.5 w-10 rounded-full bg-border-strong" />
              </View>
              <View className="flex-row items-center px-4 pb-2 pt-3">
                <Text className="flex-1 font-inter-bold text-lg text-text-primary">
                  Choose a contact
                </Text>
                <Pressable
                  onPress={() => setContactPickerOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close contact picker"
                  hitSlop={8}
                  className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
                >
                  <Ionicons name="close" size={20} color={colors.textPrimary} />
                </Pressable>
              </View>
              <ScrollView
                className="px-4"
                style={{ flexShrink: 1 }}
                showsVerticalScrollIndicator={false}
              >
                {contactOptions.map((option, index) => (
                  <Pressable
                    key={option.id}
                    onPress={() => handlePickContact(option)}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${option.fullName}`}
                    className={cn(
                      "flex-row items-center py-3 active:opacity-70",
                      index > 0 && "border-t border-border",
                    )}
                  >
                    <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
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
                            color={colors.primary}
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
                      color={colors.textSecondary}
                    />
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

