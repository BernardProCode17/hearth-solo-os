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
import { useBudget } from "@/context/BudgetContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import {
  createPurchaseItem as createPurchaseItemRequest,
  deletePurchaseItem as deletePurchaseItemRequest,
  fetchPurchaseItems,
  markPurchaseItemBought,
  updatePurchaseItem as updatePurchaseItemRequest,
  type PurchaseItemCreateInput,
  type PurchaseItemUpdateInput,
} from "@/lib/purchaseItems";
import {
  buildPurchaseExpenseInput,
  getPurchaseCategoryLabel,
  getPurchaseErrorMessage,
  planSupplySync,
  validateBoughtDraft,
  type BoughtDraftInput,
} from "@/lib/purchaseRules";
import { DEFAULT_COUNTRY_CODE, DEFAULT_REGION_CODE, type TaxSettings } from "@/lib/taxPresets";
import { getLocalTodayIso } from "@/lib/taskRules";
import type { ConsumableRow, ProfileRow, PurchaseItemRow } from "@/types/contracts";

export interface PurchasesContextValue {
  items: PurchaseItemRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  pendingIds: string[];
  refresh: () => Promise<boolean>;
  createItem: (input: PurchaseItemCreateInput) => Promise<PurchaseItemRow>;
  updateItem: (itemId: string, patch: PurchaseItemUpdateInput) => Promise<PurchaseItemRow>;
  deleteItem: (itemId: string) => Promise<void>;
  /**
   * Mark a planned item bought: optionally logs an Expense (total incl. tax,
   * which also deducts Current Funds) and ALWAYS syncs Supplies — restocking
   * the chosen/matched supply or creating a new one with the bought quantity
   * and last-bought price — then moves the item to History.
   */
  markBought: (item: PurchaseItemRow, draft: BoughtDraftInput) => Promise<PurchaseItemRow>;
}

const PurchasesContext = createContext<PurchasesContextValue | undefined>(undefined);

export function getTaxSettingsFromProfile(profile: ProfileRow | null): TaxSettings {
  return {
    countryCode: profile?.country_code ?? DEFAULT_COUNTRY_CODE,
    regionCode: profile?.region_code ?? DEFAULT_REGION_CODE,
    customTaxRate: profile?.custom_tax_rate ?? null,
    taxInclusive: profile?.tax_inclusive ?? false,
  };
}

/**
 * Buying / Purchase List state (v1.1): loads `purchase_items` and coordinates
 * Mark bought with BudgetContext (expense logging) and ConsumablesContext
 * (supply restock), so the Budget tab, Today, and Supplies stay in sync.
 */
export function PurchasesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();
  const { profile: safetyProfile } = useSafety();
  const { createExpense, deleteExpense } = useBudget();
  const { consumables, createConsumable, updateConsumable, deleteConsumable } = useConsumables();

  const [items, setItems] = useState<PurchaseItemRow[]>([]);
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
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchPurchaseItems(user.id)
      .then((rows) => {
        if (!active) return;
        setItems(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getPurchaseErrorMessage(loadError));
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
      setItems(await fetchPurchaseItems(user.id));
      return true;
    } catch (loadError) {
      setError(getPurchaseErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const setPending = useCallback((itemId: string, pending: boolean) => {
    if (pending) {
      pendingRef.current.add(itemId);
      setPendingIds((current) => (current.includes(itemId) ? current : [...current, itemId]));
    } else {
      pendingRef.current.delete(itemId);
      setPendingIds((current) => current.filter((id) => id !== itemId));
    }
  }, []);

  const createItem = useCallback(
    async (input: PurchaseItemCreateInput): Promise<PurchaseItemRow> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      setActionError(null);
      try {
        const created = await createPurchaseItemRequest(user.id, input);
        setItems((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateItem = useCallback(
    async (itemId: string, patch: PurchaseItemUpdateInput): Promise<PurchaseItemRow> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      setActionError(null);
      try {
        const updated = await updatePurchaseItemRequest(user.id, itemId, patch);
        setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteItem = useCallback(
    async (itemId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      if (pendingRef.current.has(itemId)) return;
      setActionError(null);
      setPending(itemId, true);
      try {
        await deletePurchaseItemRequest(user.id, itemId);
        setItems((current) => current.filter((item) => item.id !== itemId));
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(itemId, false);
      }
    },
    [user, setPending],
  );

  const markBought = useCallback(
    async (item: PurchaseItemRow, draft: BoughtDraftInput): Promise<PurchaseItemRow> => {
      if (!user) throw new Error("Sign in to update your Buying list.");
      if (pendingRef.current.has(item.id)) {
        throw new Error("This item is already being updated.");
      }

      const validation = validateBoughtDraft(draft, item);
      if (!validation.ok) throw new Error(validation.error);
      const bought = validation.payload;

      setActionError(null);
      setPending(item.id, true);
      const purchasedAt = new Date().toISOString();
      let expenseId: string | null = null;
      let supplySnapshot: ConsumableRow | null = null;
      let createdSupplyId: string | null = null;
      let syncedSupplyId: string | null = null;

      try {
        // 1. Optionally log the purchase to Expenses (also deducts Current Funds).
        if (bought.log_expense) {
          const taxSettings = getTaxSettingsFromProfile(safetyProfile);
          const expenseInput = buildPurchaseExpenseInput(
            {
              name: item.name,
              category: item.category,
              store_location: item.store_location,
              tax_exempt: item.tax_exempt,
            },
            { actual_price: bought.actual_price, quantity: bought.quantity },
            taxSettings,
            getLocalTodayIso(),
          );
          const expense = await createExpense(expenseInput);
          expenseId = expense.id;
        }

        // 2. ALWAYS sync Supplies: restock the chosen/matched supply or create one.
        try {
          const plan = planSupplySync({
            consumables: consumables.map((row) => ({
              id: row.id,
              name: row.name,
              quantity: row.quantity,
            })),
            itemName: item.name,
            categoryLabel: getPurchaseCategoryLabel(item.category),
            unit: item.unit,
            preferredSupplyId: bought.supply_id ?? item.linked_supply_id,
            purchasedQuantity: bought.quantity,
            actualPrice: bought.actual_price,
          });

          if (plan.mode === "update") {
            supplySnapshot = consumables.find((row) => row.id === plan.consumableId) ?? null;
            const updatedSupply = await updateConsumable(plan.consumableId, {
              quantity: plan.quantity,
              last_restocked_at: purchasedAt,
              last_price: plan.lastPrice,
            });
            syncedSupplyId = updatedSupply.id;
          } else {
            const createdSupply = await createConsumable({
              name: plan.name,
              category: plan.category,
              quantity: plan.quantity,
              unit: plan.unit,
              restock_threshold: 1,
              last_restocked_at: purchasedAt,
              last_price: plan.lastPrice,
            });
            createdSupplyId = createdSupply.id;
            syncedSupplyId = createdSupply.id;
          }
        } catch (supplyError) {
          if (expenseId) await deleteExpense(expenseId).catch(() => undefined);
          throw supplyError;
        }

        // 3. Move the purchase item to History with Expense + Supply links.
        let updated: PurchaseItemRow;
        try {
          updated = await markPurchaseItemBought(user.id, item.id, {
            ...bought,
            purchased_at: purchasedAt,
            linked_expense_id: expenseId,
            linked_supply_id: syncedSupplyId,
          });
        } catch (updateError) {
          if (expenseId) await deleteExpense(expenseId).catch(() => undefined);
          // Best-effort revert of the supply sync so Supplies stays consistent.
          try {
            if (createdSupplyId) {
              await deleteConsumable(createdSupplyId);
            } else if (supplySnapshot) {
              await updateConsumable(supplySnapshot.id, {
                quantity: supplySnapshot.quantity,
                last_restocked_at: supplySnapshot.last_restocked_at,
                last_price: supplySnapshot.last_price,
              });
            }
          } catch {
            // Best-effort only; the original error is surfaced below.
          }
          throw updateError;
        }

        setItems((current) => current.map((row) => (row.id === updated.id ? updated : row)));
        return updated;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setPending(item.id, false);
      }
    },
    [
      user,
      safetyProfile,
      consumables,
      createExpense,
      deleteExpense,
      createConsumable,
      updateConsumable,
      deleteConsumable,
      setPending,
    ],
  );

  const value = useMemo<PurchasesContextValue>(
    () => ({
      items,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createItem,
      updateItem,
      deleteItem,
      markBought,
    }),
    [
      items,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      pendingIds,
      refresh,
      createItem,
      updateItem,
      deleteItem,
      markBought,
    ],
  );

  return <PurchasesContext.Provider value={value}>{children}</PurchasesContext.Provider>;
}

export function usePurchases(): PurchasesContextValue {
  const context = useContext(PurchasesContext);
  if (!context) {
    throw new Error("usePurchases must be used within a PurchasesProvider");
  }
  return context;
}

