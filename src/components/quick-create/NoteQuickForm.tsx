import { useState } from "react";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { NotebookPickerChips } from "@/components/notes/NotebookPickerChips";
import { InlineError } from "@/components/ui";
import { useNotes } from "@/context/NotesContext";
import { sortNotebooks } from "@/lib/noteRules";
import { validateNoteDraft } from "@/lib/quickCreateRules";

export type NoteQuickFormProps = QuickFormProps & {
  /** Preselected notebook (e.g. adding a note from inside a notebook view). */
  initialNotebookId?: string | null;
};

export function NoteQuickForm({ onSaved, initialNotebookId = null }: NoteQuickFormProps) {
  const { notebooks, createNote } = useNotes();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [notebookId, setNotebookId] = useState<string | null>(initialNotebookId ?? null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sortedNotebooks = sortNotebooks(notebooks);

  const handleSave = async () => {
    if (saving) return;

    const result = validateNoteDraft({ title, body, pinned });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await createNote({ ...result.payload, notebook_id: notebookId });
      onSaved();
    } catch (error) {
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
