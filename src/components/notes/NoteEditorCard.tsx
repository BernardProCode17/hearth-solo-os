import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { NotebookPickerChips } from "@/components/notes/NotebookPickerChips";
import { InlineError } from "@/components/ui";
import { useNotes } from "@/context/NotesContext";
import { cn } from "@/lib/cn";
import { sortNotebooks } from "@/lib/noteRules";
import { hearthTokens } from "@/theme/tokens";
import type { NoteRow } from "@/types/contracts";

export type NoteEditorCardProps = {
  note: NoteRow;
  onDone: () => void;
  onCancel: () => void;
};

/**
 * Inline note editor: update title/body/pinned/notebook or delete with a
 * two-step confirm. Moving a note to "Single note" clears `notebook_id`.
 */
export function NoteEditorCard({ note, onDone, onCancel }: NoteEditorCardProps) {
  const { notebooks, updateNote, deleteNote } = useNotes();

  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [pinned, setPinned] = useState(note.pinned);
  const [notebookId, setNotebookId] = useState<string | null>(note.notebook_id ?? null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const busy = saving || deleting;
  const sortedNotebooks = sortNotebooks(notebooks);

  const handleSave = async () => {
    if (busy) return;
    if (title.trim().length === 0) {
      setFormError("Note title is required.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await updateNote(note.id, {
        title: title.trim(),
        body,
        pinned,
        notebook_id: notebookId,
      });
      onDone();
    } catch (error) {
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
                <ActivityIndicator size="small" color={hearthTokens.colors.error} />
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
