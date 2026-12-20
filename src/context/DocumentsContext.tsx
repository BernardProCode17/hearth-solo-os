import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import {
  getVaultSignedUrl,
  removeVaultFile,
  uploadVaultFile,
  type VaultFileInput,
} from "@/lib/vaultStorage";
import type { DocumentRow, DocumentType } from "@/types/contracts";

export interface UploadDocumentInput {
  title: string;
  doc_type: DocumentType;
  notes?: string | null;
  file: VaultFileInput;
}

export interface DocumentsContextValue {
  documents: DocumentRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  pendingIds: string[];
  refresh: () => Promise<boolean>;
  createDocument: (input: DocumentCreateInput) => Promise<DocumentRow>;
  /** Upload a picked file to the private `vault` bucket, then insert metadata. */
  uploadDocument: (input: UploadDocumentInput) => Promise<DocumentRow>;
  updateDocument: (documentId: string, patch: DocumentUpdateInput) => Promise<DocumentRow>;
  /** Removes the `documents` row, then best-effort removes the stored object. */
  deleteDocument: (documentId: string) => Promise<void>;
  /** Short-lived signed URL for viewing a private Vault file. */
  getDocumentSignedUrl: (documentId: string) => Promise<string>;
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
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const pendingRef = useRef<Set<string>>(new Set());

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
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      setDocuments(await fetchDocuments(user.id));
      return true;
    } catch (loadError) {
      setError(getDocumentErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const setPending = useCallback((documentId: string, pending: boolean) => {
    if (pending) {
      pendingRef.current.add(documentId);
      setPendingIds((current) =>
        current.includes(documentId) ? current : [...current, documentId],
      );
    } else {
      pendingRef.current.delete(documentId);
      setPendingIds((current) => current.filter((id) => id !== documentId));
    }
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

  const uploadDocument = useCallback(
    async (input: UploadDocumentInput): Promise<DocumentRow> => {
      if (!user) {
        const message = "Sign in to manage documents.";
        setActionError(message);
        throw new Error(message);
      }
      setActionError(null);
      try {
        const uploaded = await uploadVaultFile(user.id, input.file);
        try {
          const created = await createDocumentRequest(user.id, {
            title: input.title,
            doc_type: input.doc_type,
            notes: input.notes ?? null,
            storage_path: uploaded.storage_path,
            mime_type: uploaded.mime_type,
            size_bytes: uploaded.size_bytes,
          });
          setDocuments((current) => [created, ...current]);
          return created;
        } catch (insertError) {
          // Compensation: drop the uploaded object if the row insert failed.
          await removeVaultFile(uploaded.storage_path).catch(() => undefined);
          throw insertError;
        }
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
      if (!user) {
        const message = "Sign in to manage documents.";
        setActionError(message);
        throw new Error(message);
      }
      if (pendingRef.current.has(documentId)) return;

      const target = documents.find((doc) => doc.id === documentId);
      if (!target) {
        const message = "Document not found or already deleted.";
        setActionError(message);
        throw new Error(message);
      }

      setActionError(null);
      setPending(documentId, true);
      try {
        // Row first: a leftover Storage object is invisible, while a surviving
        // row pointing at a deleted object would break Open on the Vault.
        await deleteDocumentRequest(user.id, documentId);
        setDocuments((current) => current.filter((doc) => doc.id !== documentId));
        await removeVaultFile(target.storage_path).catch(() => undefined);
      } catch (mutationError) {
        const message = getDocumentErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(documentId, false);
      }
    },
    [user, documents, setPending],
  );

  const getDocumentSignedUrl = useCallback(
    async (documentId: string): Promise<string> => {
      if (!user) {
        const message = "Sign in to open documents.";
        setActionError(message);
        throw new Error(message);
      }
      const target = documents.find((doc) => doc.id === documentId);
      if (!target) {
        const message = "Document not found.";
        setActionError(message);
        throw new Error(message);
      }

      setActionError(null);
      try {
        return await getVaultSignedUrl(target.storage_path);
      } catch (mutationError) {
        const message = getDocumentErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, documents],
  );

  const value = useMemo<DocumentsContextValue>(
    () => ({
      documents,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createDocument,
      uploadDocument,
      updateDocument,
      deleteDocument,
      getDocumentSignedUrl,
    }),
    [
      documents,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createDocument,
      uploadDocument,
      updateDocument,
      deleteDocument,
      getDocumentSignedUrl,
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
