import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { MarkBoughtSheet } from "@/components/buying/MarkBoughtSheet";
import { PurchaseItemFormModal } from "@/components/buying/PurchaseItemFormModal";
import { PurchaseItemRow } from "@/components/buying/PurchaseItemRow";
import { PurchaseListFormModal } from "@/components/supplies/PurchaseListFormModal";
import { Badge, Card, EmptyState, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { getTaxSettingsFromProfile, usePurchases } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import {
  calculatePurchaseLineTotals,
  calculatePurchaseSummary,
  filterPurchaseItems,
  getDefaultCategoryForListType,
  getPurchaseCategoryLabel,
  getPurchaseListTypeLabel,
  validatePurchaseDraft,
  type BoughtDraftInput,
  type PurchaseDraftInput,
  type PurchaseListPayload,
} from "@/lib/purchaseRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type {
  PurchaseItemRow as PurchaseItemRowData,
  PurchaseListRow,
} from "@/types/contracts";

/**
 * Supplies → Purchase List (v1.2.1): user-created Purchase Lists (name + type)
 * backed by the same `purchase_lists` / `purchase_items` data as Budget →
 * Purchases. Opening a list shows its items + total and lets the user add
 * items right inside it (category DEFAULTS from the list type but stays fully
 * editable). Standalone single-item purchases live in Budget → Purchases.
 */
export function PurchaseListSection() {
  const { user } = useAuth();
  const {
    items,
    lists,
    loading,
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
  } = usePurchases();
  const { consumables } = useConsumables();
  const { profile } = useSafety();
  const taxSettings = getTaxSettingsFromProfile(profile);
  const todayIso = getLocalTodayIso();

  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [listFormVisible, setListFormVisible] = useState(false);
  const [editingList, setEditingList] = useState<PurchaseListRow | null>(null);
  const [itemFormVisible, setItemFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<PurchaseItemRowData | null>(null);
  const [itemSaving, setItemSaving] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);
  const [boughtTarget, setBoughtTarget] = useState<PurchaseItemRowData | null>(null);
  const [boughtSaving, setBoughtSaving] = useState(false);
  const [boughtError, setBoughtError] = useState<string | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);
  const [deletingList, setDeletingList] = useState(false);

  const selectedList = useMemo(
    () => lists.find((list) => list.id === selectedListId) ?? null,
    [lists, selectedListId],
  );

  useEffect(() => {
    if (selectedListId && !selectedList) setSelectedListId(null);
  }, [selectedListId, selectedList]);

  const allHistory = useMemo(() => filterPurchaseItems(items, "bought", "all"), [items]);

  const listSummaries = useMemo(() => {
    const map = new Map<string, { plannedCount: number; boughtCount: number; total: number }>();
    for (const list of lists) {
      const planned = filterPurchaseItems(items, "planned", "all", list.id);
      const bought = filterPurchaseItems(items, "bought", "all", list.id);
      map.set(list.id, {
        plannedCount: planned.length,
        boughtCount: bought.length,
        total: calculatePurchaseSummary(planned, taxSettings, "estimated").total,
      });
    }
    return map;
  }, [items, lists, taxSettings]);

  const detailPlanned = selectedList
    ? filterPurchaseItems(items, "planned", "all", selectedList.id)
    : [];
  const detailHistory = selectedList
    ? filterPurchaseItems(items, "bought", "all", selectedList.id)
    : [];
  const detailSummary = calculatePurchaseSummary(detailPlanned, taxSettings, "estimated");

  const openNewList = () => {
    if (!user) return;
    setEditingList(null);
    setListFormVisible(true);
  };

  const openEditList = (list: PurchaseListRow) => {
    setEditingList(list);
    setListFormVisible(true);
  };

  const handleListSubmit = async (payload: PurchaseListPayload, listId: string | null) => {
    if (listId) {
      await updateList(listId, payload);
    } else {
      const created = await createList(payload);
      setSelectedListId(created.id);
    }
  };

  const handleDeleteList = async () => {
    if (!selectedList || deletingList) return;
    setDeletingList(true);
    try {
      await deleteList(selectedList.id);
      setConfirmDeleteList(false);
      setSelectedListId(null);
    } finally {
      setDeletingList(false);
    }
  };

  const openAddItem = () => {
    if (!user) return;
    setEditingItem(null);
    setItemError(null);
    setItemFormVisible(true);
  };

  const openEditItem = (item: PurchaseItemRowData) => {
    setEditingItem(item);
    setItemError(null);
    setItemFormVisible(true);
  };

  const handleItemSubmit = async (draft: PurchaseDraftInput) => {
    const validation = validatePurchaseDraft(draft);
    if (!validation.ok) {
      setItemError(validation.error);
      return;
    }
    setItemError(null);
    setItemSaving(true);
    try {
      if (editingItem) {
        await updateItem(editingItem.id, validation.payload, draft.newListName);
      } else {
        await createItem(validation.payload, draft.newListName);
      }
      setItemFormVisible(false);
      setEditingItem(null);
    } catch (submitError) {
      setItemError(
        submitError instanceof Error ? submitError.message : "Could not save the item.",
      );
    } finally {
      setItemSaving(false);
    }
  };

  const handleConfirmBought = async (draft: BoughtDraftInput) => {
    if (!boughtTarget) return;
    setBoughtError(null);
    setBoughtSaving(true);
    try {
      await markBought(boughtTarget, draft);
      setBoughtTarget(null);
    } catch (submitError) {
      setBoughtError(
        submitError instanceof Error ? submitError.message : "Could not mark this item bought.",
      );
    } finally {
      setBoughtSaving(false);
    }
  };

  const handleConfirmDeleteItem = (itemId: string) => {
    setConfirmDeleteItemId(null);
    void deleteItem(itemId).catch(() => undefined);
  };

  return (
    <View>
      {error ? (
        <InlineError
          message={error}
          actionLabel="Retry"
          onAction={() => void refresh()}
          className="mb-3"
        />
      ) : null}
      {actionError ? (
        <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
      ) : null}

      {selectedList ? null : (
        <>
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="font-inter-semibold text-base text-text-primary">
                Purchase Lists
              </Text>
              <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                Create lists like Weekly Groceries or Apartment Setup — items stay in sync with
                Budget → Purchases.
              </Text>
            </View>
            <Pressable
              onPress={openNewList}
              disabled={!user}
              accessibilityRole="button"
              accessibilityLabel="New purchase list"
              className={cn(
                "ml-3 flex-row items-center rounded-full bg-primary-soft px-3 py-1.5 active:opacity-80",
                !user && "opacity-60",
              )}
            >
              <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
              <Text className="ml-0.5 font-inter-semibold text-sm text-primary">New list</Text>
            </Pressable>
          </View>

          {loading && lists.length === 0 ? (
            <View className="items-center py-8">
              <ActivityIndicator color={hearthTokens.colors.primary} />
            </View>
          ) : lists.length === 0 ? (
            <EmptyState
              icon="list-outline"
              title="No purchase lists yet"
              description="Create a list, pick its type, then add items right inside it. Single items can still be added without a list in Budget → Purchases."
              actionLabel={user ? "New list" : undefined}
              onAction={user ? openNewList : undefined}
              className="py-8"
            />
          ) : (
            <View className="mt-3 gap-3">
              {lists.map((list) => {
                const info = listSummaries.get(list.id);
                return (
                  <Card
                    key={list.id}
                    onPress={() => setSelectedListId(list.id)}
                    accessibilityLabel={`Open purchase list ${list.name}`}
                  >
                    <View className="flex-row items-center">
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
                        <Ionicons
                          name="list-outline"
                          size={20}
                          color={hearthTokens.colors.primary}
                        />
                      </View>
                      <View className="flex-1 pr-2">
                        <Text
                          className="font-inter-semibold text-base text-text-primary"
                          numberOfLines={1}
                        >
                          {list.name}
                        </Text>
                        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                          {info?.plannedCount ?? 0} planned · {info?.boughtCount ?? 0} bought ·
                          Est. {formatCAD(info?.total ?? 0)}
                        </Text>
                      </View>
                      <Badge label={getPurchaseListTypeLabel(list.list_type)} tone="neutral" />
                      <View className="ml-2">
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={hearthTokens.colors.textSecondary}
                        />
                      </View>
                    </View>
                    {list.notes ? (
                      <Text
                        className="mt-2 font-inter-regular text-xs text-text-secondary"
                        numberOfLines={2}
                      >
                        {list.notes}
                      </Text>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          )}
        </>
      )}

      {selectedList ? (
        <>
          <Pressable
            onPress={() => {
              setSelectedListId(null);
              setConfirmDeleteList(false);
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to all purchase lists"
            className="flex-row items-center self-start py-1 active:opacity-70"
          >
            <Ionicons name="chevron-back" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-0.5 font-inter-semibold text-sm text-primary">All lists</Text>
          </Pressable>

          <Card className="mt-2">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-2">
                <Text className="font-inter-semibold text-base text-text-primary">
                  {selectedList.name}
                </Text>
                <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
                  <Badge
                    label={getPurchaseListTypeLabel(selectedList.list_type)}
                    tone="primary"
                  />
                  <Badge label={`${detailPlanned.length} planned`} tone="neutral" />
                  {detailHistory.length > 0 ? (
                    <Badge label={`${detailHistory.length} bought`} tone="neutral" />
                  ) : null}
                </View>
              </View>
              <Pressable
                onPress={() => openEditList(selectedList)}
                accessibilityRole="button"
                accessibilityLabel={`Edit list ${selectedList.name}`}
                hitSlop={6}
                className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
              >
                <Ionicons
                  name="pencil-outline"
                  size={16}
                  color={hearthTokens.colors.textSecondary}
                />
              </Pressable>
            </View>

            {selectedList.notes ? (
              <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                {selectedList.notes}
              </Text>
            ) : null}

            <View className="mt-3 flex-row border-t border-border pt-3">
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-xs text-text-secondary">Subtotal</Text>
                <Text className="mt-1 font-inter-semibold text-sm text-text-primary">
                  {formatCAD(detailSummary.subtotal)}
                </Text>
              </View>
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  {detailSummary.taxInclusive ? "Incl. tax" : "Est. tax"}
                </Text>
                <Text className="mt-1 font-inter-semibold text-sm text-text-primary">
                  {formatCAD(detailSummary.tax)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">List total</Text>
                <Text className="mt-1 font-inter-bold text-sm text-text-primary">
                  {formatCAD(detailSummary.total)}
                </Text>
              </View>
            </View>
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Tax: {detailSummary.taxRateLabel} · items added here default to{" "}
              {getPurchaseCategoryLabel(getDefaultCategoryForListType(selectedList.list_type))}
            </Text>

            <Pressable
              onPress={openAddItem}
              disabled={!user}
              accessibilityRole="button"
              accessibilityLabel="Add item to this list"
              className={cn(
                "mt-3 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                !user && "opacity-60",
              )}
            >
              <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
              <Text className="ml-1.5 font-inter-semibold text-sm text-white">
                Add item to list
              </Text>
            </Pressable>

            {confirmDeleteList ? (
              <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                <Text className="flex-1 font-inter-medium text-xs text-error">
                  Delete this list? Items stay in Budget → Purchases without a list.
                </Text>
                <Pressable
                  onPress={() => setConfirmDeleteList(false)}
                  disabled={deletingList}
                  accessibilityRole="button"
                  accessibilityLabel="Keep list"
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleDeleteList()}
                  disabled={deletingList}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm delete list"
                  className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-xs text-white">
                    {deletingList ? "Deleting…" : "Delete"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => setConfirmDeleteList(true)}
                accessibilityRole="button"
                accessibilityLabel="Delete list"
                className="mt-2 self-start py-1 active:opacity-70"
              >
                <Text className="font-inter-semibold text-xs text-error">Delete list</Text>
              </Pressable>
            )}
          </Card>

          <Text className="mt-4 font-inter-semibold text-sm text-text-secondary">
            Planned items
          </Text>
          {detailPlanned.length > 0 ? (
            <View className="mt-2 gap-3">
              {detailPlanned.map((item) => (
                <PurchaseItemRow
                  key={item.id}
                  item={item}
                  isHistory={false}
                  todayIso={todayIso}
                  lineTotals={calculatePurchaseLineTotals(
                    item.estimated_price ?? 0,
                    item.quantity,
                    item.tax_exempt,
                    taxSettings,
                  )}
                  pending={pendingIds.includes(item.id)}
                  confirmDelete={confirmDeleteItemId === item.id}
                  onEdit={() => openEditItem(item)}
                  onMarkBought={() => {
                    setBoughtError(null);
                    setBoughtTarget(item);
                  }}
                  onRequestDelete={() => setConfirmDeleteItemId(item.id)}
                  onCancelDelete={() => setConfirmDeleteItemId(null)}
                  onConfirmDelete={() => handleConfirmDeleteItem(item.id)}
                />
              ))}
            </View>
          ) : (
            <Card className="mt-2">
              <Text className="font-inter-medium text-sm text-text-primary">
                No planned items yet
              </Text>
              <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                Tap Add item to list — the category defaults from the list type, and you can pick
                any other category.
              </Text>
            </Card>
          )}

          {detailHistory.length > 0 ? (
            <>
              <Text className="mt-4 font-inter-semibold text-sm text-text-secondary">Bought</Text>
              <View className="mt-2 gap-3">
                {detailHistory.map((item) => (
                  <PurchaseItemRow
                    key={item.id}
                    item={item}
                    isHistory
                    todayIso={todayIso}
                    lineTotals={calculatePurchaseLineTotals(
                      item.actual_price ?? item.estimated_price ?? 0,
                      item.quantity,
                      item.tax_exempt,
                      taxSettings,
                    )}
                    pending={pendingIds.includes(item.id)}
                    confirmDelete={confirmDeleteItemId === item.id}
                    onEdit={() => openEditItem(item)}
                    onMarkBought={() => {
                      setBoughtError(null);
                      setBoughtTarget(item);
                    }}
                    onRequestDelete={() => setConfirmDeleteItemId(item.id)}
                    onCancelDelete={() => setConfirmDeleteItemId(null)}
                    onConfirmDelete={() => handleConfirmDeleteItem(item.id)}
                  />
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}

      <PurchaseListFormModal
        visible={listFormVisible}
        list={editingList}
        onClose={() => {
          setListFormVisible(false);
          setEditingList(null);
        }}
        onSubmit={handleListSubmit}
      />

      <PurchaseItemFormModal
        visible={itemFormVisible}
        item={editingItem}
        supplies={consumables}
        lists={lists}
        historyItems={allHistory}
        defaultListId={selectedList?.id ?? null}
        defaultCategory={
          selectedList ? getDefaultCategoryForListType(selectedList.list_type) : undefined
        }
        saving={itemSaving}
        error={itemError}
        onClose={() => {
          if (itemSaving) return;
          setItemFormVisible(false);
          setEditingItem(null);
        }}
        onSubmit={(draft) => void handleItemSubmit(draft)}
      />

      <MarkBoughtSheet
        item={boughtTarget}
        supplies={consumables}
        taxSettings={taxSettings}
        saving={boughtSaving}
        error={boughtError}
        onClose={() => {
          if (boughtSaving) return;
          setBoughtTarget(null);
          setBoughtError(null);
        }}
        onConfirm={(draft) => void handleConfirmBought(draft)}
      />
    </View>
  );
}



