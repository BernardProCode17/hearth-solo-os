import { useState } from "react";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { useNotes } from "@/context/NotesContext";
import { validateNoteDraft } from "@/lib/quickCreateRules";

export function NoteQuickForm({ onSaved }: QuickFormProps) {
  const { createNote } = useNotes();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
      await createNote(result.payload);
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
