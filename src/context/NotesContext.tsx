import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import {
  createNotebook as createNotebookRequest,
  deleteNotebook as deleteNotebookRequest,
  fetchNotebooks,
  updateNotebook as updateNotebookRequest,
  type NotebookCreateInput,
  type NotebookUpdateInput,
} from "@/lib/notebooks";
import {
  createNote as createNoteRequest,
  deleteNote as deleteNoteRequest,
  fetchNotes,
  getNoteErrorMessage,
  updateNote as updateNoteRequest,
  type NoteCreateInput,
  type NoteUpdateInput,
} from "@/lib/notes";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import { removeVaultFile } from "@/lib/vaultStorage";
import type { NoteRow, NotebookRow } from "@/types/contracts";

export interface NotesContextValue {
  notes: NoteRow[];
  /** User-created notebooks (v1.3.1); notes with no notebook are Single Notes. */
  notebooks: NotebookRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createNote: (input: NoteCreateInput) => Promise<NoteRow>;
  updateNote: (noteId: string, patch: NoteUpdateInput) => Promise<NoteRow>;
  deleteNote: (noteId: string) => Promise<void>;
  createNotebook: (input: NotebookCreateInput) => Promise<NotebookRow>;
  updateNotebook: (notebookId: string, patch: NotebookUpdateInput) => Promise<NotebookRow>;
  deleteNotebook: (notebookId: string) => Promise<void>;
}

const NotesContext = createContext<NotesContextValue | undefined>(undefined);

/** Shared notes state for Notes (#10) and Quick Create (#3). */
export function NotesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [notebooks, setNotebooks] = useState<NotebookRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setNotes([]);
      setNotebooks([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchNotes(user.id), fetchNotebooks(user.id)])
      .then(([rows, notebookRows]) => {
        if (!active) return;
        setNotes(rows);
        setNotebooks(notebookRows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getNoteErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      const [rows, notebookRows] = await Promise.all([
        fetchNotes(user.id),
        fetchNotebooks(user.id),
      ]);
      setNotes(rows);
      setNotebooks(notebookRows);
      return true;
    } catch (loadError) {
      setError(getNoteErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createNote = useCallback(
    async (input: NoteCreateInput): Promise<NoteRow> => {
      if (!user) throw new Error("Sign in to manage notes.");
      setActionError(null);
      try {
        const created = await createNoteRequest(user.id, input);
        setNotes((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateNote = useCallback(
    async (noteId: string, patch: NoteUpdateInput): Promise<NoteRow> => {
      if (!user) throw new Error("Sign in to manage notes.");
      setActionError(null);
      try {
        const updated = await updateNoteRequest(user.id, noteId, patch);
        setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)));
        return updated;
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteNote = useCallback(
    async (noteId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage notes.");
      setActionError(null);
      try {
        const deleted = await deleteNoteRequest(user.id, noteId);
        setNotes((current) => current.filter((note) => note.id !== noteId));
        // Row-first cleanup: remove the note's private vault photos best-effort
        // (same pattern as RenterCareContext maintenance requests, v1.6.1).
        for (const path of deleted.photo_paths) {
          invalidateSignedUrl(path);
          void removeVaultFile(path).catch(() => undefined);
        }
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createNotebook = useCallback(
    async (input: NotebookCreateInput): Promise<NotebookRow> => {
      if (!user) throw new Error("Sign in to manage notebooks.");
      setActionError(null);
      try {
        const created = await createNotebookRequest(user.id, input);
        setNotebooks((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateNotebook = useCallback(
    async (notebookId: string, patch: NotebookUpdateInput): Promise<NotebookRow> => {
      if (!user) throw new Error("Sign in to manage notebooks.");
      setActionError(null);
      try {
        const updated = await updateNotebookRequest(user.id, notebookId, patch);
        setNotebooks((current) =>
          current.map((notebook) => (notebook.id === updated.id ? updated : notebook)),
        );
        return updated;
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  /** Deleting a notebook keeps its notes: mirrors `on delete set null` locally. */
  const deleteNotebook = useCallback(
    async (notebookId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage notebooks.");
      setActionError(null);
      try {
        await deleteNotebookRequest(user.id, notebookId);
        setNotebooks((current) => current.filter((notebook) => notebook.id !== notebookId));
        setNotes((current) =>
          current.map((note) =>
            note.notebook_id === notebookId ? { ...note, notebook_id: null } : note,
          ),
        );
      } catch (mutationError) {
        const message = getNoteErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<NotesContextValue>(
    () => ({
      notes,
      notebooks,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createNote,
      updateNote,
      deleteNote,
      createNotebook,
      updateNotebook,
      deleteNotebook,
    }),
    [
      notes,
      notebooks,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createNote,
      updateNote,
      deleteNote,
      createNotebook,
      updateNotebook,
      deleteNotebook,
    ],
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotes(): NotesContextValue {
  const context = useContext(NotesContext);
  if (!context) {
    throw new Error("useNotes must be used within a NotesProvider");
  }
  return context;
}
