import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { NotebookPickerChips } from "@/components/notes/NotebookPickerChips";
import { InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { cn } from "@/lib/cn";
import { sortNotebooks } from "@/lib/noteRules";
import { pickPhotosFromLibrary, type PickedPhoto } from "@/lib/photoPicker";
import { validateNoteDraft } from "@/lib/quickCreateRules";
import { removeVaultFiles, uploadVaultFile } from "@/lib/vaultStorage";
import { MAX_NOTE_PHOTOS } from "@/lib/vaultRules";
import { keepwellTokens } from "@/theme/tokens";

export type NoteQuickFormProps = QuickFormProps & {
  /** Preselected notebook (e.g. adding a note from inside a notebook view). */
  initialNotebookId?: string | null;
};

/**
 * Quick Create → New Note (v1.6.1 also attaches private photos, migration 018):
 * picked photos upload to the private `vault` bucket under `<uid>/notes/` on
 * save via the shared `uploadVaultFile` pipeline (same Android HEIC/bytes path
 * as Maintenance photos) and roll back best-effort when the save fails.
 */
export function NoteQuickForm({ onSaved, initialNotebookId = null }: NoteQuickFormProps) {
  const { user } = useAuth();
  const { notebooks, createNote } = useNotes();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [notebookId, setNotebookId] = useState<string | null>(initialNotebookId ?? null);
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sortedNotebooks = sortNotebooks(notebooks);
  const totalPhotos = pickedPhotos.length;

  const handlePickPhotos = async () => {
    if (saving) return;
    setFormError(null);
    const remaining = MAX_NOTE_PHOTOS - totalPhotos;
    if (remaining <= 0) {
      setFormError(`Keep up to ${MAX_NOTE_PHOTOS} photos per note.`);
      return;
    }
    const result = await pickPhotosFromLibrary({
      limit: remaining,
      namePrefix: "note-photo",
      permissionMessage: "Allow photo access in your device settings to attach note photos.",
    });
    if (result.photos.length > 0) {
      setPickedPhotos((current) => [...current, ...result.photos].slice(0, MAX_NOTE_PHOTOS));
    }
    if (result.error) setFormError(result.error);
  };

  const handleRemovePicked = (index: number) => {
    if (saving) return;
    setPickedPhotos((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setFormError(null);
  };

  const handleSave = async () => {
    if (saving) return;

    const result = validateNoteDraft({ title, body, pinned });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    const uploadedPaths: string[] = [];
    try {
      if (pickedPhotos.length > 0) {
        if (!user) throw new Error("Sign in to upload note photos.");
        for (const photo of pickedPhotos) {
          const uploaded = await uploadVaultFile(user.id, photo, { folder: "notes" });
          uploadedPaths.push(uploaded.storage_path);
        }
      }
      await createNote({
        ...result.payload,
        notebook_id: notebookId,
        photo_paths: uploadedPaths,
      });
      onSaved();
    } catch (error) {
      if (uploadedPaths.length > 0) void removeVaultFiles(uploadedPaths).catch(() => undefined);
      setFormError(error instanceof Error ? error.message : "Could not save the note.");
      setSaving(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      <QuickTextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Wi-Fi password"
        required
      />

      <QuickTextField
        label="Note"
        value={body}
        onChangeText={setBody}
        placeholder="Write your note"
        multiline
      />

      <Text className="mt-1 font-inter-medium text-sm text-text-secondary">Photos (optional)</Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Up to {MAX_NOTE_PHOTOS} photos ({totalPhotos}/{MAX_NOTE_PHOTOS}) — stored privately in your
        Vault and shown through short-lived signed links.
      </Text>
      {totalPhotos > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-3">
          {pickedPhotos.map((photo, index) => (
            <View key={`${photo.uri}-${index}`} style={{ width: 72, height: 72 }}>
              <Image
                source={{ uri: photo.uri }}
                style={{ width: 72, height: 72 }}
                resizeMode="cover"
                className="rounded-xl border border-border"
                accessibilityLabel="Selected note photo"
              />
              <Pressable
                onPress={() => handleRemovePicked(index)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Remove selected photo"
                hitSlop={8}
                className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                style={{ position: "absolute", right: -6, top: -6 }}
              >
                <Text className="font-inter-bold text-xs text-error">{"\u00d7"}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <Pressable
        onPress={() => void handlePickPhotos()}
        disabled={saving || totalPhotos >= MAX_NOTE_PHOTOS}
        accessibilityRole="button"
        accessibilityLabel="Add note photo"
        className={cn(
          "mt-3 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
          (saving || totalPhotos >= MAX_NOTE_PHOTOS) && "opacity-50",
        )}
      >
        <Ionicons name="image-outline" size={15} color={keepwellTokens.colors.primary} />
        <Text className="ml-1 font-inter-semibold text-sm text-primary">Add photo</Text>
      </Pressable>

      <NotebookPickerChips
        notebooks={sortedNotebooks}
        selectedId={notebookId}
        onSelect={setNotebookId}
        disabled={saving}
      />

      <QuickToggleRow
        label="Pin note"
        description="Keep this note at the top of Notes"
        value={pinned}
        onChange={setPinned}
      />

      <QuickSaveButton label="Save note" saving={saving} onPress={handleSave} />
    </>
  );
}
