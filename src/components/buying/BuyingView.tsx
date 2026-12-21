import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { MarkBoughtSheet } from "@/components/buying/MarkBoughtSheet";
import { PurchaseItemFormModal } from "@/components/buying/PurchaseItemFormModal";
import { PurchaseItemRow } from "@/components/buying/PurchaseItemRow";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { Card, EmptyState, InlineError, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { getTaxSettingsFromProfile, usePurchases } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import {
  PURCHASE_CATEGORY_FILTER_OPTIONS,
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
import { hearthTokens } from "@/theme/tokens";
import type {
  PurchaseItemRow as PurchaseItemRowData,
  PurchaseItemStatus,
} from "@/types/contracts";

export type BuyingViewProps = {
  /** When true (Quick Create → Planned purchase), opens the Add modal once. */
  autoOpenAdd?: boolean;
  onAutoAddHandled?: () => void;
};

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1">
      <Text className="font-inter-medium text-xs text-text-secondary">{label}</Text>
      <Text numberOfLines={1} className="mt-1 font-inter-bold text-base text-text-primary">
        {value}
      </Text>
    </View>
  );
}

/**
 * Buying / Purchase List (v1.1) inside the Budget tab: Planned vs History
 * tabs, category pills, tax-aware summary, Add/Edit modal and Mark bought
 * confirm sheet. Clearly separate from Supplies (what the user already owns).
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
  const [formVisible, setFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<PurchaseItemRowData | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [boughtTarget, setBoughtTarget] = useState<PurchaseItemRowData | null>(null);
  const [boughtSaving, setBoughtSaving] = useState(false);
  const [boughtError, setBoughtError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const handleConfirmDelete = (itemId: string) => {
    setConfirmDeleteId(null);
    void deleteItem(itemId).catch(() => undefined);
  };

  const renderSummaryCard = (title: string, summary: PurchaseSummary, totalLabel: string) => (
    <Card className="mt-3">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-sm text-text-primary">{title}</Text>
        <Text className="font-inter-medium text-xs text-text-secondary">
          {summary.itemCount} {summary.itemCount === 1 ? "item" : "items"}
        </Text>
      </View>
      <View className="mt-3 flex-row">
        <SummaryStat label="Subtotal" value={formatCAD(summary.subtotal)} />
        <SummaryStat
          label={summary.taxInclusive ? "Incl. tax" : "Est. tax"}
          value={formatCAD(summary.tax)}
        />
        <SummaryStat label={totalLabel} value={formatCAD(summary.total)} />
      </View>
      <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
        Tax: {summary.taxRateLabel}
        {summary.taxInclusive ? " · prices include tax" : ""}
        {summary.taxExemptCount > 0 ? ` · ${summary.taxExemptCount} tax-exempt` : ""}
      </Text>
    </Card>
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

      <SegmentedControl
        className="mt-3"
        options={[
          { value: "planned", label: "Planned" },
          { value: "bought", label: "History" },
        ]}
        value={statusTab}
        onChange={setStatusTab}
      />
      <OptionChipGroup
        label="Category"
        options={PURCHASE_CATEGORY_FILTER_OPTIONS}
        value={categoryFilter}
        onChange={setCategoryFilter}
      />
      {lists.length > 0 ? (
        <OptionChipGroup
          label="List"
          options={listFilterOptions}
          value={effectiveListFilter}
          onChange={setListFilter}
        />
      ) : null}

      {statusTab === "planned"
        ? renderSummaryCard("Planned summary", plannedSummary, "Est. total")
        : renderSummaryCard("History totals", historySummary, "Paid total")}

      {loading && items.length === 0 ? (
        <View className="items-center py-8">
          <ActivityIndicator color={hearthTokens.colors.primary} />
        </View>
      ) : visibleItems.length > 0 ? (
        <View className="mt-3 gap-3">
          {visibleItems.map((item) => (
            <PurchaseItemRow
              key={item.id}
              item={item}
              isHistory={statusTab === "bought"}
              todayIso={todayIso}
              lineTotals={calculatePurchaseLineTotals(
                statusTab === "bought"
                  ? (item.actual_price ?? item.estimated_price ?? 0)
                  : (item.estimated_price ?? 0),
                item.quantity,
                item.tax_exempt,
                taxSettings,
              )}
              pending={pendingIds.includes(item.id)}
              confirmDelete={confirmDeleteId === item.id}
              onEdit={() => openEditForm(item)}
              onMarkBought={() => {
                setBoughtError(null);
                setBoughtTarget(item);
              }}
              onRequestDelete={() => setConfirmDeleteId(item.id)}
              onCancelDelete={() => setConfirmDeleteId(null)}
              onConfirmDelete={() => handleConfirmDelete(item.id)}
            />
          ))}
        </View>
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

      <PurchaseItemFormModal
        visible={formVisible}
        item={editingItem}
        supplies={consumables}
        lists={lists}
        historyItems={allHistoryItems}
        saving={formSaving}
        error={formError}
        onClose={() => {
          if (formSaving) return;
          setFormVisible(false);
          setEditingItem(null);
        }}
        onSubmit={(draft) => void handleSubmitDraft(draft)}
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
