import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { MarkBoughtSheet } from "@/components/buying/MarkBoughtSheet";
import { PurchaseItemFormModal } from "@/components/buying/PurchaseItemFormModal";
import { PurchaseItemRow } from "@/components/buying/PurchaseItemRow";
import { PurchaseListFormModal } from "@/components/supplies/PurchaseListFormModal";
import { EmptyState, GroupedCard, InlineError, ListRow } from "@/components/ui";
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
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type {
  PurchaseItemRow as PurchaseItemRowData,
  PurchaseListRow,
} from "@/types/contracts";

export type PurchaseListSectionProps = {
  /** Incremented by the Supplies screen's + Add button to open New list / Add item. */
  addSignal?: number;
};

/**
 * Supplies → Purchase List (v1.5 UI 2): user-created Purchase Lists (name +
 * type) backed by the same `purchase_lists` / `purchase_items` data as Budget
 * → Purchases. The list index is a flat grouped list (`Week 2 Grocery · 1
 * item · $3.25`); opening a list shows a compact summary strip and sleek flat
 * item rows (circular check → Mark Bought sheet; tap the row to edit/delete).
 */
export function PurchaseListSection({ addSignal = 0 }: PurchaseListSectionProps) {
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
  const [itemDeleting, setItemDeleting] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);
  const [boughtTarget, setBoughtTarget] = useState<PurchaseItemRowData | null>(null);
  const [boughtSaving, setBoughtSaving] = useState(false);
  const [boughtError, setBoughtError] = useState<string | null>(null);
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

  const lastAddSignal = useRef(addSignal);
  useEffect(() => {
    if (addSignal === lastAddSignal.current) return;
    lastAddSignal.current = addSignal;
    if (addSignal <= 0) return;
    if (selectedList) openAddItem();
    else openNewList();
  }, [addSignal, selectedList]);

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

  const handleDeleteEditingItem = async () => {
    if (!editingItem || itemDeleting) return;
    setItemDeleting(true);
    setItemError(null);
    try {
      await deleteItem(editingItem.id);
      setItemFormVisible(false);
      setEditingItem(null);
    } catch (deleteError) {
      setItemError(
        deleteError instanceof Error ? deleteError.message : "Could not delete the item.",
      );
    } finally {
      setItemDeleting(false);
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

  const renderItemRow = (item: PurchaseItemRowData, index: number, isHistory: boolean) => (
    <PurchaseItemRow
      key={item.id}
      item={item}
      isHistory={isHistory}
      todayIso={todayIso}
      divider={index > 0}
      lineTotals={calculatePurchaseLineTotals(
        isHistory ? (item.actual_price ?? item.estimated_price ?? 0) : (item.estimated_price ?? 0),
        item.quantity,
        item.tax_exempt,
        taxSettings,
      )}
      pending={pendingIds.includes(item.id)}
      onEdit={() => openEditItem(item)}
      onMarkBought={() => {
        setBoughtError(null);
        setBoughtTarget(item);
      }}
    />
  );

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
          <Text className="font-inter-regular text-xs text-text-secondary">
            Create lists like Weekly Groceries or Apartment Setup — items stay in sync with Budget
            → Purchases.
          </Text>

          {loading && lists.length === 0 ? (
            <View className="items-center py-8">
              <ActivityIndicator color={hearthTokens.colors.primary} />
            </View>
          ) : lists.length === 0 ? (
            <EmptyState
              icon="list-outline"
              title="No purchase lists yet"
              description="Tap + Add to create a list, pick its type, then add items right inside it. Single items can still be added without a list in Budget → Purchases."
              actionLabel={user ? "New list" : undefined}
              onAction={user ? openNewList : undefined}
              className="py-8"
            />
          ) : (
            <GroupedCard className="mt-3">
              {lists.map((list, index) => {
                const info = listSummaries.get(list.id);
                const plannedCount = info?.plannedCount ?? 0;
                const boughtCount = info?.boughtCount ?? 0;
                const subtitle = [
                  `${plannedCount} ${plannedCount === 1 ? "item" : "items"}`,
                  formatCAD(info?.total ?? 0),
                  boughtCount > 0 ? `${boughtCount} bought` : null,
                ]
                  .filter((part): part is string => Boolean(part))
                  .join(" · ");
                return (
                  <ListRow
                    key={list.id}
                    title={list.name}
                    subtitle={subtitle}
                    divider={index > 0}
                    showChevron
                    onPress={() => setSelectedListId(list.id)}
                    accessibilityLabel={`Open purchase list ${list.name}`}
                    right={
                      <Text className="font-inter-regular text-[11px] text-text-secondary">
                        {getPurchaseListTypeLabel(list.list_type)}
                      </Text>
                    }
                  />
                );
              })}
            </GroupedCard>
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
            hitSlop={6}
            className="flex-row items-center self-start py-1 active:opacity-70"
          >
            <Ionicons name="chevron-back" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-0.5 font-inter-semibold text-sm text-primary">All lists</Text>
          </Pressable>

          <View className="mt-3 flex-row items-start justify-between">
            <View className="flex-1 pr-2">
              <Text className="font-inter-semibold text-base text-text-primary">
                {selectedList.name}
              </Text>
              <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                {getPurchaseListTypeLabel(selectedList.list_type)} list · {detailPlanned.length}{" "}
                planned
                {detailHistory.length > 0 ? ` · ${detailHistory.length} bought` : ""}
              </Text>
              {selectedList.notes ? (
                <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                  {selectedList.notes}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => openEditList(selectedList)}
              accessibilityRole="button"
              accessibilityLabel={`Edit list ${selectedList.name}`}
              hitSlop={6}
              className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:bg-surface-secondary"
            >
              <Ionicons
                name="pencil-outline"
                size={15}
                color={hearthTokens.colors.textSecondary}
              />
            </Pressable>
          </View>

          <View className="mt-3 rounded-xl border border-border bg-surface px-3 py-2">
            <View className="flex-row flex-wrap items-center">
              <Text className="font-inter-medium text-xs text-text-secondary">
                {detailSummary.itemCount} {detailSummary.itemCount === 1 ? "item" : "items"} ·{" "}
              </Text>
              <Text style={tabularNums} className="font-inter-medium text-xs text-text-primary">
                {formatCAD(detailSummary.subtotal)}
              </Text>
              <Text className="font-inter-regular text-xs text-text-secondary"> + </Text>
              <Text style={tabularNums} className="font-inter-medium text-xs text-text-primary">
                {formatCAD(detailSummary.tax)}
              </Text>
              <Text className="font-inter-regular text-xs text-text-secondary">
                {detailSummary.taxInclusive ? " incl. tax = " : " tax = "}
              </Text>
              <Text style={tabularNums} className="font-inter-semibold text-xs text-text-primary">
                {formatCAD(detailSummary.total)}
              </Text>
            </View>
            <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
              List total · Tax: {detailSummary.taxRateLabel} · items default to{" "}
              {getPurchaseCategoryLabel(getDefaultCategoryForListType(selectedList.list_type))}
            </Text>
          </View>

          <View className="mt-3 flex-row items-center">
            <Pressable
              onPress={openAddItem}
              disabled={!user}
              accessibilityRole="button"
              accessibilityLabel="Add item to this list"
              className={cn(
                "flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80",
                !user && "opacity-60",
              )}
            >
              <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
              <Text className="ml-0.5 font-inter-semibold text-sm text-white">Add item</Text>
            </Pressable>
          </View>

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
              hitSlop={6}
              className="mt-2 self-start py-1 active:opacity-70"
            >
              <Text className="font-inter-semibold text-xs text-error">Delete list</Text>
            </Pressable>
          )}

          <Text className="mb-2 mt-5 font-inter-semibold text-sm text-text-secondary">
            Planned items
          </Text>
          {detailPlanned.length > 0 ? (
            <GroupedCard>
              {detailPlanned.map((item, index) => renderItemRow(item, index, false))}
            </GroupedCard>
          ) : (
            <Text className="font-inter-regular text-xs text-text-secondary">
              No planned items yet — tap Add item; the category defaults from the list type and
              stays editable.
            </Text>
          )}

          {detailHistory.length > 0 ? (
            <>
              <Text className="mb-2 mt-5 font-inter-semibold text-sm text-text-secondary">
                Bought
              </Text>
              <GroupedCard>
                {detailHistory.map((item, index) => renderItemRow(item, index, true))}
              </GroupedCard>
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
        deleting={itemDeleting}
        error={itemError}
        onClose={() => {
          if (itemSaving || itemDeleting) return;
          setItemFormVisible(false);
          setEditingItem(null);
        }}
        onSubmit={(draft) => void handleItemSubmit(draft)}
        onDelete={editingItem ? () => void handleDeleteEditingItem() : undefined}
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

