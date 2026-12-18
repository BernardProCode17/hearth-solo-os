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
  createConsumable as createConsumableRequest,
  deleteConsumable as deleteConsumableRequest,
  fetchConsumables,
  getConsumableErrorMessage,
  updateConsumable as updateConsumableRequest,
  type ConsumableCreateInput,
  type ConsumableUpdateInput,
} from "@/lib/consumables";
import { getConsumeUpdate, getRestockUpdate } from "@/lib/supplyRules";
import type { ConsumableRow } from "@/types/contracts";

export interface ConsumablesContextValue {
  consumables: ConsumableRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  pendingIds: string[];
  refresh: () => Promise<boolean>;
  createConsumable: (input: ConsumableCreateInput) => Promise<ConsumableRow>;
  updateConsumable: (
    consumableId: string,
    patch: ConsumableUpdateInput,
  ) => Promise<ConsumableRow>;
  deleteConsumable: (consumableId: string) => Promise<void>;
  /** Tap-to-restock: +1 quantity with `last_restocked_at = now`. */
  restockConsumable: (consumable: ConsumableRow) => Promise<ConsumableRow | null>;
  /** Consume one unit (clamped at 0). */
  consumeConsumable: (consumable: ConsumableRow) => Promise<ConsumableRow | null>;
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
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const pendingRef = useRef<Set<string>>(new Set());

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
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      setConsumables(await fetchConsumables(user.id));
      return true;
    } catch (loadError) {
      setError(getConsumableErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const setPending = useCallback((consumableId: string, pending: boolean) => {
    if (pending) {
      pendingRef.current.add(consumableId);
      setPendingIds((current) =>
        current.includes(consumableId) ? current : [...current, consumableId],
      );
    } else {
      pendingRef.current.delete(consumableId);
      setPendingIds((current) => current.filter((id) => id !== consumableId));
    }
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

  const restockConsumable = useCallback(
    async (consumable: ConsumableRow): Promise<ConsumableRow | null> => {
      if (!user) {
        const message = "Sign in to manage supplies.";
        setActionError(message);
        throw new Error(message);
      }
      if (pendingRef.current.has(consumable.id)) return null;

      setActionError(null);
      setPending(consumable.id, true);
      try {
        const update = getRestockUpdate(consumable);
        const updated = await updateConsumableRequest(user.id, consumable.id, update);
        setConsumables((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        return updated;
      } catch (mutationError) {
        const message = getConsumableErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(consumable.id, false);
      }
    },
    [user, setPending],
  );

  const consumeConsumable = useCallback(
    async (consumable: ConsumableRow): Promise<ConsumableRow | null> => {
      if (!user) {
        const message = "Sign in to manage supplies.";
        setActionError(message);
        throw new Error(message);
      }
      if (pendingRef.current.has(consumable.id)) return null;

      setActionError(null);
      setPending(consumable.id, true);
      try {
        const update = getConsumeUpdate(consumable);
        const updated = await updateConsumableRequest(user.id, consumable.id, update);
        setConsumables((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        return updated;
      } catch (mutationError) {
        const message = getConsumableErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(consumable.id, false);
      }
    },
    [user, setPending],
  );

  const value = useMemo<ConsumablesContextValue>(
    () => ({
      consumables,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createConsumable,
      updateConsumable,
      deleteConsumable,
      restockConsumable,
      consumeConsumable,
    }),
    [
      consumables,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createConsumable,
      updateConsumable,
      deleteConsumable,
      restockConsumable,
      consumeConsumable,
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
