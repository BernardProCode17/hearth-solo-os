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
import { EmptyState, InlineError, ScreenHeader, SegmentedControl } from "@/components/ui";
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
    <View className="flex-1 bg-surface-secondary">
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
        <SegmentedControl options={SECTION_OPTIONS} value={section} onChange={setSection} />

        {section === "inventory" ? (
          <>
            <View className="mt-4 flex-row items-center justify-between">
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-sm text-text-secondary">
                  {consumables.length} {consumables.length === 1 ? "item" : "items"}
                  {lowCount > 0 ? ` · ${lowCount} need restock` : ""}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  Everything you own at home — tap an item to restock +1.
                </Text>
              </View>
              <Pressable
                onPress={openAddItem}
                accessibilityRole="button"
                accessibilityLabel="Add inventory item"
                className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
              >
                <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
                <Text className="ml-0.5 font-inter-semibold text-sm text-white">Add item</Text>
              </Pressable>
            </View>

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
              <View className="mt-4 gap-3">
                {sortedConsumables.map((item) => (
                  <SupplyRow
                    key={item.id}
                    item={item}
                    todayIso={todayIso}
                    pending={pendingIds.includes(item.id)}
                    onRestock={() => handleRestock(item)}
                    onConsume={() => handleConsume(item)}
                    onEdit={() => openEditItem(item)}
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                icon="cube-outline"
                title="No items yet"
                description="Log items you already own — or they'll appear automatically when you mark a purchase bought."
                actionLabel="Add item"
                onAction={openAddItem}
                className="py-10"
              />
            )}
          </>
        ) : (
          <View className="mt-4">
            <PurchaseListSection />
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
