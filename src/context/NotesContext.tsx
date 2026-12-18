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
  createNote as createNoteRequest,
  deleteNote as deleteNoteRequest,
  fetchNotes,
  getNoteErrorMessage,
  updateNote as updateNoteRequest,
  type NoteCreateInput,
  type NoteUpdateInput,
} from "@/lib/notes";
import type { NoteRow } from "@/types/contracts";

export interface NotesContextValue {
  notes: NoteRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createNote: (input: NoteCreateInput) => Promise<NoteRow>;
  updateNote: (noteId: string, patch: NoteUpdateInput) => Promise<NoteRow>;
  deleteNote: (noteId: string) => Promise<void>;
}

const NotesContext = createContext<NotesContextValue | undefined>(undefined);

/** Shared notes state for Notes (#10) and Quick Create (#3). */
export function NotesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setNotes([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchNotes(user.id)
      .then((rows) => {
        if (!active) return;
        setNotes(rows);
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
      setNotes(await fetchNotes(user.id));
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
        await deleteNoteRequest(user.id, noteId);
        setNotes((current) => current.filter((note) => note.id !== noteId));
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
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createNote,
      updateNote,
      deleteNote,
    }),
    [
      notes,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createNote,
      updateNote,
      deleteNote,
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
