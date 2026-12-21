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
import { getIdCardErrorMessage } from "@/lib/idCardRules";
import {
  createIdCard as createIdCardRequest,
  deleteIdCard as deleteIdCardRequest,
  fetchIdCards,
  updateIdCard as updateIdCardRequest,
  type IdCardCreateInput,
  type IdCardUpdateInput,
} from "@/lib/idCards";
import { removeVaultFile } from "@/lib/vaultStorage";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import type { IdCardRow } from "@/types/contracts";

export interface IdCardsContextValue {
  cards: IdCardRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createIdCard: (input: IdCardCreateInput) => Promise<IdCardRow>;
  updateIdCard: (cardId: string, patch: IdCardUpdateInput) => Promise<IdCardRow>;
  /** Deletes the DB row first, then best-effort removes its private Vault objects. */
  deleteIdCard: (cardId: string) => Promise<void>;
}

const IdCardsContext = createContext<IdCardsContextValue | undefined>(undefined);

/**
 * Shared ID cards state for ID Cards (#18) and the More hub badge. Loads
 * `id_cards` (migration `015_ids_and_contacts.sql`) for the signed-in user
 * once onboarding is complete. Front/back scans live only in the private
 * `vault` bucket; deleting a card or replacing/removing a scan best-effort
 * removes the old Vault object (DB row first, storage second).
 */
export function IdCardsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [cards, setCards] = useState<IdCardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setCards([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchIdCards(user.id)
      .then((rows) => {
        if (!active) return;
        setCards(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getIdCardErrorMessage(loadError));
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
      setCards(await fetchIdCards(user.id));
      return true;
    } catch (loadError) {
      setError(getIdCardErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createIdCard = useCallback(
    async (input: IdCardCreateInput): Promise<IdCardRow> => {
      if (!user) throw new Error("Sign in to manage ID cards.");
      setActionError(null);
      try {
        const created = await createIdCardRequest(user.id, input);
        setCards((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getIdCardErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateIdCard = useCallback(
    async (cardId: string, patch: IdCardUpdateInput): Promise<IdCardRow> => {
      if (!user) throw new Error("Sign in to manage ID cards.");
      setActionError(null);
      const previous = cards.find((card) => card.id === cardId) ?? null;
      try {
        const updated = await updateIdCardRequest(user.id, cardId, patch);
        setCards((current) => current.map((card) => (card.id === updated.id ? updated : card)));
        // Replaced or removed scan: best-effort cleanup of the old Vault object.
        for (const field of ["front_photo_path", "back_photo_path"] as const) {
          const oldPath = previous?.[field] ?? null;
          if (oldPath && patch[field] !== undefined && patch[field] !== oldPath) {
            invalidateSignedUrl(oldPath);
            void removeVaultFile(oldPath).catch(() => undefined);
          }
        }
        return updated;
      } catch (mutationError) {
        const message = getIdCardErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, cards],
  );

  const deleteIdCard = useCallback(
    async (cardId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage ID cards.");
      setActionError(null);
      try {
        const deleted = await deleteIdCardRequest(user.id, cardId);
        setCards((current) => current.filter((card) => card.id !== cardId));
        if (deleted.front_photo_path) {
          invalidateSignedUrl(deleted.front_photo_path);
          void removeVaultFile(deleted.front_photo_path).catch(() => undefined);
        }
        if (deleted.back_photo_path) {
          invalidateSignedUrl(deleted.back_photo_path);
          void removeVaultFile(deleted.back_photo_path).catch(() => undefined);
        }
      } catch (mutationError) {
        const message = getIdCardErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<IdCardsContextValue>(
    () => ({
      cards,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createIdCard,
      updateIdCard,
      deleteIdCard,
    }),
    [
      cards,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createIdCard,
      updateIdCard,
      deleteIdCard,
    ],
  );

  return <IdCardsContext.Provider value={value}>{children}</IdCardsContext.Provider>;
}

export function useIdCards(): IdCardsContextValue {
  const context = useContext(IdCardsContext);
  if (!context) {
    throw new Error("useIdCards must be used within an IdCardsProvider");
  }
  return context;
}

