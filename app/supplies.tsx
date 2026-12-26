import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { ContextButton } from "@/components/navigation/ContextButton";
import { PurchaseListSection } from "@/components/supplies/PurchaseListSection";
import { SuppliesCreateModal, type SuppliesCreateMode } from "@/components/supplies/SuppliesCreateModal";
import { SupplyItemFormModal } from "@/components/supplies/SupplyItemFormModal";
import { SupplyRow } from "@/components/supplies/SupplyRow";
import {
  EmptyState,
  GroupedCard,
  InlineError,
  ScreenHeader,
  SegmentedControl,
} from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { usePurchases } from "@/context/PurchasesContext";
import { goBackOr } from "@/lib/navigation";
import type { PurchaseListPayload } from "@/lib/purchaseRules";
import {
  countLowStock,
  sortConsumablesForSupplies,
  type SupplyItemPayload,
} from "@/lib/supplyRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { keepwellTokens } from "@/theme/tokens";
import type { ConsumableRow } from "@/types/contracts";

type SuppliesSection = "inventory" | "purchase_list";

const SECTION_OPTIONS: { value: SuppliesSection; label: string }[] = [
  { value: "inventory", label: "Inventory" },
  { value: "purchase_list", label: "Purchase List" },
];

/**
 * Supplies (#4, v1.2.1) split into two sections:
 * - **Inventory**: every item the household currently owns (restock +1 tap,
 *   consume −1, low/out badges, prominent "+ Add item" modal with quantities,
 *   low-stock toggle, last-bought price/date, edit + delete).
 * - **Purchase List**: user-created Purchase Lists (name + type) that share
 *   the same `purchase_lists` / `purchase_items` data as Budget → Purchases;
 *   items added inside a list default their category from the list type.
 */
export default function SuppliesScreen() {
  const {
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
  } = useConsumables();
  const { refresh: refreshPurchases, createList } = usePurchases();

  const [section, setSection] = useState<SuppliesSection>("inventory");
  const [itemFormVisible, setItemFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ConsumableRow | null>(null);
  /** v1.8.0: Context Button modal — one sheet with New Supply | Purchase List. */
  const [createVisible, setCreateVisible] = useState(false);
  const [createMode, setCreateMode] = useState<SuppliesCreateMode>("supply");
  /** v1.7.0: Quick Create → "For this screen" redirect (`?add=inventory|list|item`). */
  const [autoAdd, setAutoAdd] = useState<"item" | null>(null);
  const params = useLocalSearchParams<{ add?: string; tab?: string; t?: string }>();
  const addParam = Array.isArray(params.add) ? params.add[0] : params.add;
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const handledAddRef = useRef<string | null>(null);

  const todayIso = getLocalTodayIso();
  const sortedConsumables = sortConsumablesForSupplies(consumables);
  const lowCount = countLowStock(consumables);

  const handleRestock = (item: ConsumableRow) => {
    void restockConsumable(item).catch(() => undefined);
  };

  const handleConsume = (item: ConsumableRow) => {
    void consumeConsumable(item).catch(() => undefined);
  };

  /** Context Button: opens the single create modal on the matching tab. */
  const openCreate = (mode: SuppliesCreateMode) => {
    setCreateMode(mode);
    setCreateVisible(true);
  };

  const openEditItem = (item: ConsumableRow) => {
    setEditingItem(item);
    setItemFormVisible(true);
  };

  useEffect(() => {
    const add = (addParam ?? "").trim().toLowerCase();
    if (!add) return;
    const key = `${add}:${tabParam ?? ""}`;
    if (handledAddRef.current === key) return;
    handledAddRef.current = key;
    router.setParams({ add: "", tab: "", t: "" });
    if (add === "inventory") {
      setSection("inventory");
      openCreate("supply");
      return;
    }
    if (add === "list") {
      setSection("purchase_list");
      openCreate("list");
      return;
    }
    if (add === "item") {
      setSection("purchase_list");
      setAutoAdd("item");
    }
  }, [addParam, tabParam]);

  const handleCreateSupply = async (payload: SupplyItemPayload) => {
    await createConsumable(payload);
    setSection("inventory");
  };

  const handleCreateList = async (payload: PurchaseListPayload) => {
    await createList(payload);
    setSection("purchase_list");
  };

  const handleItemSubmit = async (payload: SupplyItemPayload, itemId: string | null) => {
    if (itemId) {
      await updateConsumable(itemId, payload);
    } else {
      await createConsumable(payload);
    }
  };

  const handleItemDelete = async (item: ConsumableRow) => {
    await deleteConsumable(item.id);
  };

  const handleRefresh = () => {
    void Promise.all([refresh(), refreshPurchases()]);
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Supplies"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 112 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
          />
        }
      >
        <SegmentedControl options={SECTION_OPTIONS} value={section} onChange={setSection} />

        {section === "inventory" ? (
          <>
            <Text className="mt-4 font-inter-regular text-xs text-text-secondary">
              {consumables.length} {consumables.length === 1 ? "item" : "items"}
              {lowCount > 0 ? ` · ${lowCount} need${lowCount === 1 ? "s" : ""} restock` : ""} — tap
              an item to restock +1.
            </Text>

            {error ? (
              <InlineError
                message={error}
                actionLabel="Retry"
                onAction={handleRefresh}
                className="mt-4"
              />
            ) : null}

            {actionError ? (
              <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
            ) : null}

            {loading && consumables.length === 0 ? (
              <View className="items-center py-10">
                <ActivityIndicator color={keepwellTokens.colors.primary} />
              </View>
            ) : sortedConsumables.length > 0 ? (
              <GroupedCard className="mt-3">
                {sortedConsumables.map((item, index) => (
                  <SupplyRow
                    key={item.id}
                    item={item}
                    todayIso={todayIso}
                    pending={pendingIds.includes(item.id)}
                    divider={index > 0}
                    onRestock={() => handleRestock(item)}
                    onConsume={() => handleConsume(item)}
                    onEdit={() => openEditItem(item)}
                  />
                ))}
              </GroupedCard>
            ) : (
              <EmptyState
                icon="cube-outline"
                title="No items yet"
                description="Log items you already own — tap the green + button to add one, or turn on Add to Supplies inventory when marking a purchase bought."
                className="py-10"
              />
            )}
          </>
        ) : (
          <View className="mt-4">
            <PurchaseListSection
              autoAdd={autoAdd}
              onAutoAddHandled={() => setAutoAdd(null)}
            />
          </View>
        )}
      </ScrollView>

      <ContextButton
        accessibilityLabel="Add to Supplies"
        accessibilityHint="Opens the New Supply or Purchase List form"
        onPress={() => openCreate(section === "purchase_list" ? "list" : "supply")}
      />

      <SuppliesCreateModal
        visible={createVisible}
        initialMode={createMode}
        onClose={() => setCreateVisible(false)}
        onSupplySubmit={handleCreateSupply}
        onListSubmit={handleCreateList}
      />

      <SupplyItemFormModal
        visible={itemFormVisible}
        item={editingItem}
        onClose={() => {
          setItemFormVisible(false);
          setEditingItem(null);
        }}
        onSubmit={handleItemSubmit}
        onDelete={handleItemDelete}
      />
    </View>
  );
}
