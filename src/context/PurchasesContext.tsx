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
  createPurchaseList as createPurchaseListRequest,
  deletePurchaseList as deletePurchaseListRequest,
  fetchPurchaseLists,
  updatePurchaseList as updatePurchaseListRequest,
  type PurchaseListUpdateInput,
} from "@/lib/purchaseLists";
import {
  buildPurchaseExpenseInput,
  getDefaultListTypeForCategory,
  getPurchaseCategoryLabel,
  getPurchaseErrorMessage,
  planSupplyForNewPurchase,
  planSupplySync,
  validateBoughtDraft,
  type BoughtDraftInput,
  type PurchaseListPayload,
} from "@/lib/purchaseRules";
import { DEFAULT_COUNTRY_CODE, DEFAULT_REGION_CODE, type TaxSettings } from "@/lib/taxPresets";
import { getLocalTodayIso } from "@/lib/taskRules";
import type {
  ConsumableRow,
  ProfileRow,
  PurchaseItemCategory,
  PurchaseItemRow,
  PurchaseListRow,
} from "@/types/contracts";

export interface PurchasesContextValue {
  items: PurchaseItemRow[];
  /** User-created Purchase Lists (migration 012) shared with Supplies → Purchase List. */
  lists: PurchaseListRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  pendingIds: string[];
  refresh: () => Promise<boolean>;
  /**
   * Create a planned purchase. When `newListName` is non-empty, a Purchase
   * List with that name is found or created (type defaults from the item's
   * category) and the item is attached to it. With `options.createSupply`
   * (v1.7.1 "Also create a Supply" toggle) a Supply is created — or an
   * existing same-name Supply linked — and stored as `linked_supply_id`.
   */
  createItem: (
    input: PurchaseItemCreateInput,
    newListName?: string | null,
    options?: { createSupply?: boolean },
  ) => Promise<PurchaseItemRow>;
  updateItem: (
    itemId: string,
    patch: PurchaseItemUpdateInput,
    newListName?: string | null,
  ) => Promise<PurchaseItemRow>;
  deleteItem: (itemId: string) => Promise<void>;
  createList: (input: PurchaseListPayload) => Promise<PurchaseListRow>;
  updateList: (listId: string, patch: PurchaseListUpdateInput) => Promise<PurchaseListRow>;
  /** Delete a list; its items keep their `list_name` label (list_id set null). */
  deleteList: (listId: string) => Promise<void>;
  /**
   * Mark a planned item bought: optionally logs an Expense (total incl. tax,
   * which also deducts Current Funds) and — only when `add_to_supplies` is true
   * (the Mark bought sheet "Add to Supplies inventory" toggle, default OFF,
   * v1.6.1) — restocks/creates a Supply, then moves the item to History.
   */
  markBought: (item: PurchaseItemRow, draft: BoughtDraftInput) => Promise<PurchaseItemRow>;
}

const PurchasesContext = createContext<PurchasesContextValue | undefined>(undefined);

export function getTaxSettingsFromProfile(profile: ProfileRow | null): TaxSettings {
  return {
    countryCode: profile?.country_code ?? DEFAULT_COUNTRY_CODE,
    regionCode: profile?.region_code ?? DEFAULT_REGION_CODE,
    customTaxRate: profile?.custom_tax_rate ?? null,
    // v1.11.0: `tax_mode` is the source of truth; the legacy boolean is the fallback.
    taxMode: profile?.tax_mode ?? null,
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
  const [lists, setLists] = useState<PurchaseListRow[]>([]);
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
      setLists([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchPurchaseItems(user.id), fetchPurchaseLists(user.id)])
      .then(([itemRows, listRows]) => {
        if (!active) return;
        setItems(itemRows);
        setLists(listRows);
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
      const [itemRows, listRows] = await Promise.all([
        fetchPurchaseItems(user.id),
        fetchPurchaseLists(user.id),
      ]);
      setItems(itemRows);
      setLists(listRows);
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

  /**
   * Resolve the list fields for a purchase item save: a typed new list name is
   * found (case-insensitive) or created (type defaults from the item category),
   * else an existing list id is attached with its current name, else the
   * provided label is kept (or cleared).
   */
  const resolveListFields = useCallback(
    async (
      requested: { list_id?: string | null; list_name?: string | null },
      newListName: string | null | undefined,
      category: PurchaseItemCategory | undefined,
    ): Promise<{ list_id: string | null; list_name: string | null }> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      const typedName = (newListName ?? "").trim();
      if (typedName.length > 0) {
        const existing = lists.find(
          (list) => list.name.trim().toLowerCase() === typedName.toLowerCase(),
        );
        if (existing) return { list_id: existing.id, list_name: existing.name };
        const created = await createPurchaseListRequest(user.id, {
          name: typedName,
          list_type: getDefaultListTypeForCategory(category ?? "other"),
          notes: null,
        });
        setLists((current) => [created, ...current]);
        return { list_id: created.id, list_name: created.name };
      }
      const requestedId = requested.list_id ?? null;
      if (requestedId) {
        const existing = lists.find((list) => list.id === requestedId);
        if (existing) return { list_id: existing.id, list_name: existing.name };
        return { list_id: requestedId, list_name: requested.list_name ?? null };
      }
      return { list_id: null, list_name: requested.list_name ?? null };
    },
    [user, lists],
  );

  const createItem = useCallback(
    async (
      input: PurchaseItemCreateInput,
      newListName?: string | null,
      options?: { createSupply?: boolean },
    ): Promise<PurchaseItemRow> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      setActionError(null);
      try {
        const listFields = await resolveListFields(
          { list_id: input.list_id, list_name: input.list_name },
          newListName,
          input.category,
        );

        // v1.7.1: optional "Also create a Supply" — link an existing same-name
        // supply or create one, then store it as the item's linked_supply_id.
        let linkedSupplyId = input.linked_supply_id;
        let createdSupplyId: string | null = null;
        if (options?.createSupply) {
          const plan = planSupplyForNewPurchase({
            consumables: consumables.map((row) => ({
              id: row.id,
              name: row.name,
              quantity: row.quantity,
            })),
            itemName: input.name,
            categoryLabel: getPurchaseCategoryLabel(input.category),
            quantity: input.quantity,
            unit: input.unit,
          });
          if (plan.mode === "link") {
            linkedSupplyId = plan.consumableId;
          } else {
            const supply = await createConsumable({
              name: plan.name,
              category: plan.category,
              quantity: plan.quantity,
              unit: plan.unit,
              restock_threshold: plan.restockThreshold,
              last_restocked_at: null,
              last_price: null,
            });
            createdSupplyId = supply.id;
            linkedSupplyId = supply.id;
          }
        }

        let created: PurchaseItemRow;
        try {
          created = await createPurchaseItemRequest(user.id, {
            ...input,
            ...listFields,
            linked_supply_id: linkedSupplyId,
          });
        } catch (itemError) {
          if (createdSupplyId) await deleteConsumable(createdSupplyId).catch(() => undefined);
          throw itemError;
        }
        setItems((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, resolveListFields, consumables, createConsumable, deleteConsumable],
  );

  const updateItem = useCallback(
    async (
      itemId: string,
      patch: PurchaseItemUpdateInput,
      newListName?: string | null,
    ): Promise<PurchaseItemRow> => {
      if (!user) throw new Error("Sign in to manage your Buying list.");
      setActionError(null);
      try {
        let effectivePatch = patch;
        if (
          newListName !== undefined ||
          patch.list_id !== undefined ||
          patch.list_name !== undefined
        ) {
          const listFields = await resolveListFields(
            { list_id: patch.list_id, list_name: patch.list_name },
            newListName,
            patch.category,
          );
          effectivePatch = { ...patch, ...listFields };
        }
        const updated = await updatePurchaseItemRequest(user.id, itemId, effectivePatch);
        setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        return updated;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, resolveListFields],
  );

  const createList = useCallback(
    async (input: PurchaseListPayload): Promise<PurchaseListRow> => {
      if (!user) throw new Error("Sign in to manage purchase lists.");
      setActionError(null);
      try {
        const created = await createPurchaseListRequest(user.id, input);
        setLists((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateList = useCallback(
    async (listId: string, patch: PurchaseListUpdateInput): Promise<PurchaseListRow> => {
      if (!user) throw new Error("Sign in to manage purchase lists.");
      setActionError(null);
      try {
        const updated = await updatePurchaseListRequest(user.id, listId, patch);
        setLists((current) => current.map((list) => (list.id === updated.id ? updated : list)));
        // Keep the denormalized item label in sync when a list is renamed.
        if (patch.name !== undefined) {
          setItems((current) =>
            current.map((item) =>
              item.list_id === updated.id ? { ...item, list_name: updated.name } : item,
            ),
          );
        }
        return updated;
      } catch (mutationError) {
        const message = getPurchaseErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteList = useCallback(
    async (listId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage purchase lists.");
      setActionError(null);
      try {
        await deletePurchaseListRequest(user.id, listId);
        setLists((current) => current.filter((list) => list.id !== listId));
        // Mirror ON DELETE SET NULL locally; items keep their list_name label.
        setItems((current) =>
          current.map((item) =>
            item.list_id === listId ? { ...item, list_id: null } : item,
          ),
        );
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

        // 2. Opt-in Supplies sync (v1.6.1): only when the user turned on
        //    "Add to Supplies inventory" — restock the chosen/matched supply or create one.
        if (bought.add_to_supplies) {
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
        }

        // 3. Move the purchase item to History with Expense + Supply links
        //    (an untouched existing supply link is preserved when the sync is off).
        let updated: PurchaseItemRow;
        try {
          updated = await markPurchaseItemBought(user.id, item.id, {
            ...bought,
            purchased_at: purchasedAt,
            linked_expense_id: expenseId,
            linked_supply_id: syncedSupplyId ?? item.linked_supply_id,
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
      lists,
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
      createList,
      updateList,
      deleteList,
      markBought,
    }),
    [
      items,
      lists,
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
      createList,
      updateList,
      deleteList,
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

