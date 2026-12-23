import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateHeaderButton } from "@/components/navigation/QuickCreateHeaderButton";
import { PurchaseListSection } from "@/components/supplies/PurchaseListSection";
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
import {
  countLowStock,
  sortConsumablesForSupplies,
  type SupplyItemPayload,
} from "@/lib/supplyRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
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
  const { refresh: refreshPurchases } = usePurchases();

  const [section, setSection] = useState<SuppliesSection>("inventory");
  const [itemFormVisible, setItemFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ConsumableRow | null>(null);
  /** Bumped by the + Add button on the Purchase List tab (opens New list / Add item). */
  const [addSignal, setAddSignal] = useState(0);

  const todayIso = getLocalTodayIso();
  const sortedConsumables = sortConsumablesForSupplies(consumables);
  const lowCount = countLowStock(consumables);

  const handleRestock = (item: ConsumableRow) => {
    void restockConsumable(item).catch(() => undefined);
  };

  const handleConsume = (item: ConsumableRow) => {
    void consumeConsumable(item).catch(() => undefined);
  };

  const openAddItem = () => {
    setEditingItem(null);
    setItemFormVisible(true);
  };

  const openEditItem = (item: ConsumableRow) => {
    setEditingItem(item);
    setItemFormVisible(true);
  };

  const handleAddPress = () => {
    if (section === "inventory") {
      openAddItem();
      return;
    }
    setAddSignal((current) => current + 1);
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
        right={<QuickCreateHeaderButton />}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        <View className="flex-row items-center gap-2">
          <SegmentedControl
            className="flex-1"
            options={SECTION_OPTIONS}
            value={section}
            onChange={setSection}
          />
          <Pressable
            onPress={handleAddPress}
            accessibilityRole="button"
            accessibilityLabel={
              section === "inventory" ? "Add inventory item" : "Add purchase list or item"
            }
            hitSlop={6}
            className="h-10 flex-row items-center rounded-xl bg-primary px-3 active:opacity-80"
          >
            <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
            <Text className="ml-0.5 font-inter-semibold text-sm text-white">Add</Text>
          </Pressable>
        </View>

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
                <ActivityIndicator color={hearthTokens.colors.primary} />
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
                description="Log items you already own — or turn on Add to Supplies inventory when marking a purchase bought."
                actionLabel="Add item"
                onAction={openAddItem}
                className="py-10"
              />
            )}
          </>
        ) : (
          <View className="mt-4">
            <PurchaseListSection addSignal={addSignal} />
          </View>
        )}
      </ScrollView>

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
