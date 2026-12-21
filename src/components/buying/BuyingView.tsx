import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { MarkBoughtSheet } from "@/components/buying/MarkBoughtSheet";
import { PurchaseFilterSheet } from "@/components/buying/PurchaseFilterSheet";
import { PurchaseItemFormModal } from "@/components/buying/PurchaseItemFormModal";
import { PurchaseItemRow } from "@/components/buying/PurchaseItemRow";
import { EmptyState, GroupedCard, InlineError, SegmentedControl, StatusDot } from "@/components/ui";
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
  validatePurchaseDraft,
  type BoughtDraftInput,
  type PurchaseCategoryFilter,
  type PurchaseDraftInput,
  type PurchaseSummary,
} from "@/lib/purchaseRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type {
  PurchaseItemRow as PurchaseItemRowData,
  PurchaseItemStatus,
} from "@/types/contracts";

export type BuyingViewProps = {
  /** When true (Quick Create → Planned purchase), opens the Add modal once. */
  autoOpenAdd?: boolean;
  onAutoAddHandled?: () => void;
};

/** Compact inline summary strip: `4 items · $1,352.81 + $161.95 tax = $1,514.76`. */
function SummaryStrip({ summary, totalLabel }: { summary: PurchaseSummary; totalLabel: string }) {
  return (
    <View className="mt-3 rounded-xl border border-border bg-surface px-3 py-2">
      <View className="flex-row flex-wrap items-center">
        <Text className="font-inter-medium text-xs text-text-secondary">
          {summary.itemCount} {summary.itemCount === 1 ? "item" : "items"} ·{" "}
        </Text>
        <Text style={tabularNums} className="font-inter-medium text-xs text-text-primary">
          {formatCAD(summary.subtotal)}
        </Text>
        <Text className="font-inter-regular text-xs text-text-secondary"> + </Text>
        <Text style={tabularNums} className="font-inter-medium text-xs text-text-primary">
          {formatCAD(summary.tax)}
        </Text>
        <Text className="font-inter-regular text-xs text-text-secondary">
          {summary.taxInclusive ? " incl. tax = " : " tax = "}
        </Text>
        <Text style={tabularNums} className="font-inter-semibold text-xs text-text-primary">
          {formatCAD(summary.total)}
        </Text>
      </View>
      <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
        {totalLabel} · Tax: {summary.taxRateLabel}
        {summary.taxInclusive ? " · prices include tax" : ""}
        {summary.taxExemptCount > 0 ? ` · ${summary.taxExemptCount} tax-exempt` : ""}
      </Text>
    </View>
  );
}

/**
 * Buying / Purchase List (v1.5 UI 2 declutter) inside the Budget tab: one
 * Planned | History toggle + one compact Filter button (Category & List chips
 * live in a bottom sheet), a compact inline summary strip, and sleek flat rows
 * (circular check button → Mark Bought sheet; tap the row to edit/delete).
 * Clearly separate from Supplies (what the user already owns).
 */
export function BuyingView({ autoOpenAdd = false, onAutoAddHandled }: BuyingViewProps) {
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
    markBought,
  } = usePurchases();
  const { consumables } = useConsumables();
  const { profile } = useSafety();
  const taxSettings = getTaxSettingsFromProfile(profile);
  const todayIso = getLocalTodayIso();

  const [statusTab, setStatusTab] = useState<PurchaseItemStatus>("planned");
  const [categoryFilter, setCategoryFilter] = useState<PurchaseCategoryFilter>("all");
  const [listFilter, setListFilter] = useState<string>("all");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<PurchaseItemRowData | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formDeleting, setFormDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [boughtTarget, setBoughtTarget] = useState<PurchaseItemRowData | null>(null);
  const [boughtSaving, setBoughtSaving] = useState(false);
  const [boughtError, setBoughtError] = useState<string | null>(null);

  const effectiveListFilter =
    listFilter === "all" || listFilter === "none" || lists.some((list) => list.id === listFilter)
      ? listFilter
      : "all";
  const listFilterOptions = [
    { value: "all", label: "All lists" },
    { value: "none", label: "No list" },
    ...lists.map((list) => ({ value: list.id, label: list.name })),
  ];

  const plannedItems = filterPurchaseItems(items, "planned", categoryFilter, effectiveListFilter);
  const historyItems = filterPurchaseItems(items, "bought", categoryFilter, effectiveListFilter);
  const allHistoryItems = filterPurchaseItems(items, "bought", "all");
  const plannedSummary = calculatePurchaseSummary(plannedItems, taxSettings, "estimated");
  const historySummary = calculatePurchaseSummary(historyItems, taxSettings, "actual");
  const visibleItems = statusTab === "planned" ? plannedItems : historyItems;
  const unfilteredCount = items.filter((item) => item.status === statusTab).length;
  const hasActiveFilters = categoryFilter !== "all" || effectiveListFilter !== "all";

  const openAddForm = () => {
    if (!user) return;
    setEditingItem(null);
    setFormError(null);
    setFormVisible(true);
  };

  const openEditForm = (item: PurchaseItemRowData) => {
    setEditingItem(item);
    setFormError(null);
    setFormVisible(true);
  };

  useEffect(() => {
    if (!autoOpenAdd) return;
    if (user) {
      setStatusTab("planned");
      setEditingItem(null);
      setFormError(null);
      setFormVisible(true);
    }
    onAutoAddHandled?.();
  }, [autoOpenAdd, user?.id]);

  const handleSubmitDraft = async (draft: PurchaseDraftInput) => {
    const validation = validatePurchaseDraft(draft);
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    setFormSaving(true);
    try {
      if (editingItem) {
        await updateItem(editingItem.id, validation.payload, draft.newListName);
      } else {
        await createItem(validation.payload, draft.newListName);
      }
      setFormVisible(false);
      setEditingItem(null);
    } catch (submitError) {
      setFormError(
        submitError instanceof Error ? submitError.message : "Could not save the purchase item.",
      );
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteEditing = async () => {
    if (!editingItem || formDeleting) return;
    setFormDeleting(true);
    setFormError(null);
    try {
      await deleteItem(editingItem.id);
      setFormVisible(false);
      setEditingItem(null);
    } catch (deleteError) {
      setFormError(
        deleteError instanceof Error ? deleteError.message : "Could not delete the purchase item.",
      );
    } finally {
      setFormDeleting(false);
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

      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">Purchases</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            Plan purchases and record what you paid — Supplies updates automatically when bought.
          </Text>
        </View>
        <Pressable
          onPress={openAddForm}
          disabled={!user}
          accessibilityRole="button"
          accessibilityLabel="Add planned purchase"
          className={cn(
            "ml-3 flex-row items-center rounded-full bg-primary-soft px-3 py-1.5 active:opacity-80",
            !user && "opacity-60",
          )}
        >
          <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
          <Text className="ml-0.5 font-inter-semibold text-sm text-primary">Add item</Text>
        </Pressable>
      </View>

      {!user ? (
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          Sign in to plan purchases.
        </Text>
      ) : null}

      <View className="mt-3 flex-row items-center gap-2">
        <SegmentedControl
          className="flex-1"
          options={[
            { value: "planned", label: "Planned" },
            { value: "bought", label: "History" },
          ]}
          value={statusTab}
          onChange={setStatusTab}
        />
        <Pressable
          onPress={() => setFilterSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            hasActiveFilters ? "Filter purchases (filters active)" : "Filter purchases"
          }
          hitSlop={6}
          className={cn(
            "h-10 w-10 items-center justify-center rounded-xl border bg-surface active:bg-surface-secondary",
            hasActiveFilters ? "border-primary" : "border-border",
          )}
        >
          <Ionicons
            name="funnel-outline"
            size={16}
            color={
              hasActiveFilters
                ? hearthTokens.colors.primary
                : hearthTokens.colors.textSecondary
            }
          />
          {hasActiveFilters ? (
            <View className="absolute right-1 top-1">
              <StatusDot tone="sage" size={7} />
            </View>
          ) : null}
        </Pressable>
      </View>

      {statusTab === "planned" ? (
        <SummaryStrip summary={plannedSummary} totalLabel="Est. total" />
      ) : (
        <SummaryStrip summary={historySummary} totalLabel="Paid total" />
      )}

      {loading && items.length === 0 ? (
        <View className="items-center py-8">
          <ActivityIndicator color={hearthTokens.colors.primary} />
        </View>
      ) : visibleItems.length > 0 ? (
        <GroupedCard className="mt-3">
          {visibleItems.map((item, index) => (
            <PurchaseItemRow
              key={item.id}
              item={item}
              isHistory={statusTab === "bought"}
              todayIso={todayIso}
              divider={index > 0}
              lineTotals={calculatePurchaseLineTotals(
                statusTab === "bought"
                  ? (item.actual_price ?? item.estimated_price ?? 0)
                  : (item.estimated_price ?? 0),
                item.quantity,
                item.tax_exempt,
                taxSettings,
              )}
              pending={pendingIds.includes(item.id)}
              onEdit={() => openEditForm(item)}
              onMarkBought={() => {
                setBoughtError(null);
                setBoughtTarget(item);
              }}
            />
          ))}
        </GroupedCard>
      ) : unfilteredCount > 0 && hasActiveFilters ? (
        <EmptyState
          icon="funnel-outline"
          title="No items match these filters"
          description="Try another category or list filter."
          actionLabel="Show all"
          onAction={() => {
            setCategoryFilter("all");
            setListFilter("all");
          }}
          className="py-8"
        />
      ) : statusTab === "planned" ? (
        <EmptyState
          icon="cart-outline"
          title="No planned purchases"
          description="Add groceries or household items you plan to buy."
          actionLabel={user ? "Add item" : undefined}
          onAction={user ? openAddForm : undefined}
          className="py-8"
        />
      ) : (
        <EmptyState
          icon="archive-outline"
          title="No purchase history yet"
          description="Items appear here after you mark them bought."
          className="py-8"
        />
      )}

      <PurchaseFilterSheet
        visible={filterSheetOpen}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        listFilter={effectiveListFilter}
        listFilterOptions={listFilterOptions}
        onListChange={setListFilter}
        hasActiveFilters={hasActiveFilters}
        onReset={() => {
          setCategoryFilter("all");
          setListFilter("all");
        }}
        onClose={() => setFilterSheetOpen(false)}
      />

      <PurchaseItemFormModal
        visible={formVisible}
        item={editingItem}
        supplies={consumables}
        lists={lists}
        historyItems={allHistoryItems}
        saving={formSaving}
        deleting={formDeleting}
        error={formError}
        onClose={() => {
          if (formSaving || formDeleting) return;
          setFormVisible(false);
          setEditingItem(null);
        }}
        onSubmit={(draft) => void handleSubmitDraft(draft)}
        onDelete={editingItem ? () => void handleDeleteEditing() : undefined}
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

