import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { NotebookPickerChips } from "@/components/notes/NotebookPickerChips";
import { NotePhotoThumb } from "@/components/notes/NotePhotoThumb";
import { InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { cn } from "@/lib/cn";
import { getNotePhotoPaths, sortNotebooks } from "@/lib/noteRules";
import { pickPhotosFromLibrary, type PickedPhoto } from "@/lib/photoPicker";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import { removeVaultFile, removeVaultFiles, uploadVaultFile } from "@/lib/vaultStorage";
import { MAX_NOTE_PHOTOS } from "@/lib/vaultRules";
import { keepwellTokens } from "@/theme/tokens";
import type { NoteRow } from "@/types/contracts";

export type NoteEditorCardProps = {
  note: NoteRow;
  onDone: () => void;
  onCancel: () => void;
};

/**
 * Inline note editor: update title/body/pinned/notebook, attach/remove private
 * note photos (v1.6.1, migration 018), or delete with a two-step confirm. Moving
 * a note to "Single note" clears `notebook_id`. Photo uploads reuse the shared
 * private-vault pipeline (`uploadVaultFile` → `readPickedFileBytes`), so Android
 * HEIC/bytes behave exactly like Maintenance photos.
 */
export function NoteEditorCard({ note, onDone, onCancel }: NoteEditorCardProps) {
  const { user } = useAuth();
  const { notebooks, updateNote, deleteNote } = useNotes();

  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [pinned, setPinned] = useState(note.pinned);
  const [notebookId, setNotebookId] = useState<string | null>(note.notebook_id ?? null);
  const [keptPaths, setKeptPaths] = useState<string[]>(() => getNotePhotoPaths(note));
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const busy = saving || deleting;
  const sortedNotebooks = sortNotebooks(notebooks);
  const totalPhotos = keptPaths.length + pickedPhotos.length;

  const handlePickPhotos = async () => {
    if (busy) return;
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

  const handleRemoveExisting = (path: string) => {
    if (busy) return;
    setKeptPaths((current) => current.filter((item) => item !== path));
    setRemovedPaths((current) => (current.includes(path) ? current : [...current, path]));
    setFormError(null);
  };

  const handleRemovePicked = (index: number) => {
    if (busy) return;
    setPickedPhotos((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setFormError(null);
  };

  const handleSave = async () => {
    if (busy) return;
    if (title.trim().length === 0) {
      setFormError("Note title is required.");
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
      await updateNote(note.id, {
        title: title.trim(),
        body,
        pinned,
        notebook_id: notebookId,
        photo_paths: [...keptPaths, ...uploadedPaths],
      });
      // Photos removed while editing: delete best-effort after the row saved.
      for (const path of removedPaths) {
        invalidateSignedUrl(path);
        void removeVaultFile(path).catch(() => undefined);
      }
      onDone();
    } catch (error) {
      if (uploadedPaths.length > 0) void removeVaultFiles(uploadedPaths).catch(() => undefined);
      setFormError(error instanceof Error ? error.message : "Could not save the note.");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setFormError(null);
    setDeleting(true);
    try {
      await deleteNote(note.id);
      onDone();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not delete the note.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <View className="rounded-2xl border border-primary bg-surface p-4">
      {formError ? <InlineError message={formError} className="mb-2" /> : null}

      <QuickTextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="Note title"
        required
      />

      <QuickTextField
        label="Note"
        value={body}
        onChangeText={setBody}
        placeholder="Write your note"
        multiline
      />

      <Text className="mt-1 font-inter-medium text-sm text-text-secondary">
        Photos (optional)
      </Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Up to {MAX_NOTE_PHOTOS} photos ({totalPhotos}/{MAX_NOTE_PHOTOS}) — stored privately in your
        Vault and shown through short-lived signed links.
      </Text>
      {totalPhotos > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-3">
          {keptPaths.map((path) => (
            <NotePhotoThumb
              key={path}
              photoPath={path}
              size={72}
              onRemove={busy ? undefined : () => handleRemoveExisting(path)}
            />
          ))}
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
                disabled={busy}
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
        disabled={busy || totalPhotos >= MAX_NOTE_PHOTOS}
        accessibilityRole="button"
        accessibilityLabel="Add note photo"
        className={cn(
          "mt-3 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
          (busy || totalPhotos >= MAX_NOTE_PHOTOS) && "opacity-50",
        )}
      >
        <Ionicons name="image-outline" size={15} color={keepwellTokens.colors.primary} />
        <Text className="ml-1 font-inter-semibold text-sm text-primary">Add photo</Text>
      </Pressable>

      <NotebookPickerChips
        notebooks={sortedNotebooks}
        selectedId={notebookId}
        onSelect={setNotebookId}
        disabled={busy}
      />

      <QuickToggleRow
        label="Pin note"
        description="Keep this note at the top of Notes"
        value={pinned}
        onChange={setPinned}
      />

      <QuickSaveButton label="Save changes" saving={saving} onPress={handleSave} />

      <View className="mt-2 flex-row items-center justify-between">
        <Pressable
          onPress={onCancel}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Cancel editing"
          hitSlop={8}
          className={cn("py-2 active:opacity-70", busy && "opacity-40")}
        >
          <Text className="font-inter-semibold text-sm text-text-secondary">Cancel</Text>
        </Pressable>

        {confirmDelete ? (
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => setConfirmDelete(false)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Keep note"
              hitSlop={8}
              className="rounded-xl border border-border-strong bg-surface px-3 py-2 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Keep</Text>
            </Pressable>
            <Pressable
              onPress={handleDelete}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete note"
              className={cn(
                "flex-row items-center rounded-xl border border-error bg-error-soft px-3 py-2 active:opacity-80",
                deleting && "opacity-70",
              )}
            >
              {deleting ? (
                <ActivityIndicator size="small" color={keepwellTokens.colors.error} />
              ) : (
                <Text className="font-inter-semibold text-sm text-error">Delete note</Text>
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Delete note"
            hitSlop={8}
            className={cn("py-2 active:opacity-70", busy && "opacity-40")}
          >
            <Text className="font-inter-semibold text-sm text-error">Delete</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
