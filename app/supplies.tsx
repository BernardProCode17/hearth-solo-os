import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";

import { QuickCreateHeaderButton } from "@/components/navigation/QuickCreateHeaderButton";
import { SupplyRow } from "@/components/supplies/SupplyRow";
import { EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { goBackOr } from "@/lib/navigation";
import { countLowStock, sortConsumablesForSupplies } from "@/lib/supplyRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { ConsumableRow } from "@/types/contracts";

/**
 * Supplies (#4): tap-to-restock consumables (+1 and last_restocked_at), a
 * trailing minus to consume one, low/out thresholds, and pull-to-refresh.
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
    restockConsumable,
    consumeConsumable,
  } = useConsumables();

  const todayIso = getLocalTodayIso();
  const sortedConsumables = sortConsumablesForSupplies(consumables);
  const lowCount = countLowStock(consumables);

  const handleRestock = (item: ConsumableRow) => {
    void restockConsumable(item).catch(() => undefined);
  };

  const handleConsume = (item: ConsumableRow) => {
    void consumeConsumable(item).catch(() => undefined);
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
            onRefresh={() => {
              void refresh();
            }}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        <Text className="font-inter-medium text-sm text-text-secondary">
          {consumables.length} {consumables.length === 1 ? "supply" : "supplies"}
          {lowCount > 0 ? ` · ${lowCount} need restock` : ""}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          Tap a supply to restock +1.
        </Text>

        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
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
              />
            ))}
          </View>
        ) : (
          <EmptyState
            icon="cube-outline"
            title="No supplies yet"
            description="Add supplies you keep at home — or they'll appear automatically when you mark a purchase bought."
            actionLabel="Add supply"
            onAction={() =>
              router.push({
                pathname: "/quick-create",
                params: { suggest: "supply_document", mode: "supply", action: "supply_document" },
              })
            }
            className="py-10"
          />
        )}
      </ScrollView>
    </View>
  );
}
