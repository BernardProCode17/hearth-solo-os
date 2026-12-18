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
  createDocument as createDocumentRequest,
  deleteDocument as deleteDocumentRequest,
  fetchDocuments,
  getDocumentErrorMessage,
  updateDocument as updateDocumentRequest,
  type DocumentCreateInput,
  type DocumentUpdateInput,
} from "@/lib/documents";
import type { DocumentRow } from "@/types/contracts";

export interface DocumentsContextValue {
  documents: DocumentRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<void>;
  createDocument: (input: DocumentCreateInput) => Promise<DocumentRow>;
  updateDocument: (documentId: string, patch: DocumentUpdateInput) => Promise<DocumentRow>;
  deleteDocument: (documentId: string) => Promise<void>;
}

const DocumentsContext = createContext<DocumentsContextValue | undefined>(undefined);

/** Shared document metadata state for Vault (#5) and Quick Create (#3). */
export function DocumentsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setDocuments([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchDocuments(user.id)
      .then((rows) => {
        if (!active) return;
        setDocuments(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getDocumentErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user]);

  const refresh = useCallback(async () => {
    if (!user || onboardingStatus !== "complete") return;
    setRefreshing(true);
    setError(null);
    try {
      setDocuments(await fetchDocuments(user.id));
    } catch (loadError) {
      setError(getDocumentErrorMessage(loadError));
    } finally {
      setRefreshing(false);
    }
  }, [user, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createDocument = useCallback(
    async (input: DocumentCreateInput): Promise<DocumentRow> => {
      if (!user) throw new Error("Sign in to manage documents.");
      setActionError(null);
      try {
        const created = await createDocumentRequest(user.id, input);
        setDocuments((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getDocumentErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateDocument = useCallback(
    async (documentId: string, patch: DocumentUpdateInput): Promise<DocumentRow> => {
      if (!user) throw new Error("Sign in to manage documents.");
      setActionError(null);
      try {
        const updated = await updateDocumentRequest(user.id, documentId, patch);
        setDocuments((current) =>
          current.map((doc) => (doc.id === updated.id ? updated : doc)),
        );
        return updated;
      } catch (mutationError) {
        const message = getDocumentErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteDocument = useCallback(
    async (documentId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage documents.");
      setActionError(null);
      try {
        await deleteDocumentRequest(user.id, documentId);
        setDocuments((current) => current.filter((doc) => doc.id !== documentId));
      } catch (mutationError) {
        const message = getDocumentErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<DocumentsContextValue>(
    () => ({
      documents,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createDocument,
      updateDocument,
      deleteDocument,
    }),
    [
      documents,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createDocument,
      updateDocument,
      deleteDocument,
    ],
  );

  return <DocumentsContext.Provider value={value}>{children}</DocumentsContext.Provider>;
}

export function useDocuments(): DocumentsContextValue {
  const context = useContext(DocumentsContext);
  if (!context) {
    throw new Error("useDocuments must be used within a DocumentsProvider");
  }
  return context;
}
