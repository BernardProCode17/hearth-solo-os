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
  createConsumable as createConsumableRequest,
  deleteConsumable as deleteConsumableRequest,
  fetchConsumables,
  getConsumableErrorMessage,
  updateConsumable as updateConsumableRequest,
  type ConsumableCreateInput,
  type ConsumableUpdateInput,
} from "@/lib/consumables";
import type { ConsumableRow } from "@/types/contracts";

export interface ConsumablesContextValue {
  consumables: ConsumableRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<void>;
  createConsumable: (input: ConsumableCreateInput) => Promise<ConsumableRow>;
  updateConsumable: (
    consumableId: string,
    patch: ConsumableUpdateInput,
  ) => Promise<ConsumableRow>;
  deleteConsumable: (consumableId: string) => Promise<void>;
}

const ConsumablesContext = createContext<ConsumablesContextValue | undefined>(undefined);

/** Shared supplies state for Supplies (#4) and Quick Create (#3). */
export function ConsumablesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [consumables, setConsumables] = useState<ConsumableRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setConsumables([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchConsumables(user.id)
      .then((rows) => {
        if (!active) return;
        setConsumables(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getConsumableErrorMessage(loadError));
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
      setConsumables(await fetchConsumables(user.id));
    } catch (loadError) {
      setError(getConsumableErrorMessage(loadError));
    } finally {
      setRefreshing(false);
    }
  }, [user, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createConsumable = useCallback(
    async (input: ConsumableCreateInput): Promise<ConsumableRow> => {
      if (!user) throw new Error("Sign in to manage supplies.");
      setActionError(null);
      try {
        const created = await createConsumableRequest(user.id, input);
        setConsumables((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getConsumableErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateConsumable = useCallback(
    async (consumableId: string, patch: ConsumableUpdateInput): Promise<ConsumableRow> => {
      if (!user) throw new Error("Sign in to manage supplies.");
      setActionError(null);
      try {
        const updated = await updateConsumableRequest(user.id, consumableId, patch);
        setConsumables((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        return updated;
      } catch (mutationError) {
        const message = getConsumableErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteConsumable = useCallback(
    async (consumableId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage supplies.");
      setActionError(null);
      try {
        await deleteConsumableRequest(user.id, consumableId);
        setConsumables((current) => current.filter((item) => item.id !== consumableId));
      } catch (mutationError) {
        const message = getConsumableErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<ConsumablesContextValue>(
    () => ({
      consumables,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createConsumable,
      updateConsumable,
      deleteConsumable,
    }),
    [
      consumables,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createConsumable,
      updateConsumable,
      deleteConsumable,
    ],
  );

  return <ConsumablesContext.Provider value={value}>{children}</ConsumablesContext.Provider>;
}

export function useConsumables(): ConsumablesContextValue {
  const context = useContext(ConsumablesContext);
  if (!context) {
    throw new Error("useConsumables must be used within a ConsumablesProvider");
  }
  return context;
}
