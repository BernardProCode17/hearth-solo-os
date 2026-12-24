import { useEffect, useState } from "react";

import { NotebookForm } from "@/components/notes/NotebookFormModal";
import { NoteQuickForm } from "@/components/quick-create/NoteQuickForm";
import { FormSheetModal, SegmentedControl } from "@/components/ui";
import type { NotebookPayload } from "@/lib/noteRules";

export type NotesCreateMode = "note" | "notebook";

const MODE_OPTIONS: { value: NotesCreateMode; label: string }[] = [
  { value: "note", label: "New Note" },
  { value: "notebook", label: "New Notebook" },
];

export type NotesCreateModalProps = {
  visible: boolean;
  /** Tab shown when the modal opens. */
  initialMode: NotesCreateMode;
  /** Notebook preselected for the new note (the open notebook, if any). */
  initialNotebookId?: string | null;
  onClose: () => void;
  onNotebookSubmit: (payload: NotebookPayload) => Promise<void>;
};

/**
 * Notes Context Button modal (v1.8.0): ONE bottom sheet with a top segmented
 * toggle — **New Note | New Notebook** — that swaps the two form bodies in
 * place. The note tab reuses `NoteQuickForm` (photos, notebook chips, pin);
 * the notebook tab reuses `NotebookForm`. The FAB prefills the open notebook.
 */
export function NotesCreateModal({
  visible,
  initialMode,
  initialNotebookId = null,
  onClose,
  onNotebookSubmit,
}: NotesCreateModalProps) {
  const [mode, setMode] = useState<NotesCreateMode>(initialMode);

  useEffect(() => {
    if (visible) setMode(initialMode);
  }, [visible, initialMode]);

  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={mode === "note" ? "New note" : "New notebook"}
      closeLabel="Close notes form"
      header={<SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />}
    >
      {!visible ? null : mode === "note" ? (
        <NoteQuickForm key="note" onSaved={onClose} initialNotebookId={initialNotebookId} />
      ) : (
        <NotebookForm
          key="notebook"
          notebook={null}
          onClose={onClose}
          onSubmit={(payload) => onNotebookSubmit(payload)}
        />
      )}
    </FormSheetModal>
  );
}
