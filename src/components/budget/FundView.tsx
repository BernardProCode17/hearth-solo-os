import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Card } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { getTaxSettingsFromProfile, usePurchases } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { getPlannedExpensesTotal } from "@/lib/budgetRules";
import { buildFundsOverview } from "@/lib/fundsRules";
import { calculatePurchaseSummary, filterPurchaseItems } from "@/lib/purchaseRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

/**
 * Fund section (v1.5 UI 2, Budget tab): clean hero Current Funds figure with a
 * 3-line ledger (Current Funds − Planned Spend = Projected Leftover). The edit
 * row puts the input on its own full row and Save/Cancel below it so the
 * buttons never clip on 360–390 px screens.
 */
export function FundView() {
  const { user } = useAuth();
  const { bills, currentFunds, setCurrentFunds, expenses } = useBudget();
  const { items } = usePurchases();
  const { profile } = useSafety();
  const taxSettings = getTaxSettingsFromProfile(profile);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const plannedItems = filterPurchaseItems(items, "planned", "all");
  const plannedSummary = calculatePurchaseSummary(plannedItems, taxSettings, "estimated");
  const overview = buildFundsOverview({
    currentFunds,
    plannedPurchases: plannedSummary.total,
    plannedExpenses: getPlannedExpensesTotal(expenses),
    bills,
  });

  const startEditing = () => {
    setDraft(currentFunds.toFixed(2));
    setLocalError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setLocalError(null);
  };

  const handleSave = async () => {
    if (saving) return;
    const parsed = Number(draft.trim().replace(/[$,\s]/g, ""));
    if (draft.trim().length === 0 || !Number.isFinite(parsed) || parsed < 0) {
      setLocalError("Enter Current Funds of 0 or more.");
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      await setCurrentFunds(parsed);
      setEditing(false);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Could not save Current Funds.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-medium text-xs text-text-secondary">Current Funds</Text>
        {user !== null && !editing ? (
          <Pressable
            onPress={startEditing}
            accessibilityRole="button"
            accessibilityLabel="Edit Current Funds"
            hitSlop={8}
            className="flex-row items-center active:opacity-70"
          >
            <Ionicons name="pencil" size={13} color={keepwellTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-xs text-primary">Edit</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={tabularNums} className="mt-1 font-inter-bold text-3xl text-text-primary">
        {formatCAD(overview.currentFunds)}
      </Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        The money you have on hand right now — expenses, paid bills, and bought purchases subtract
        automatically.
      </Text>

      <View className="mt-4 border-t border-border">
        <View className="flex-row items-center justify-between py-2">
          <Text className="font-inter-medium text-sm text-text-secondary">Current Funds</Text>
          <Text style={tabularNums} className="font-inter-semibold text-sm text-text-primary">
            {formatCAD(overview.currentFunds)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between border-t border-border py-2">
          <Text className="font-inter-medium text-sm text-text-secondary">− Planned Spend</Text>
          <Text style={tabularNums} className="font-inter-semibold text-sm text-warning">
            −{formatCAD(overview.plannedSpend)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between border-t border-border py-2">
          <Text className="font-inter-semibold text-sm text-text-primary">
            = Projected Leftover
          </Text>
          <Text
            style={tabularNums}
            className={cn(
              "font-inter-bold text-base",
              overview.projectedLeftover < 0 ? "text-error" : "text-success",
            )}
          >
            {formatCAD(overview.projectedLeftover)}
          </Text>
        </View>
      </View>

      <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
        Purchases (est.) {formatCAD(overview.plannedPurchases)} · Unpaid bills{" "}
        {formatCAD(overview.unpaidBills)}
        {overview.plannedExpenses > 0
          ? ` · Planned expenses ${formatCAD(overview.plannedExpenses)}`
          : ""}
      </Text>

      {editing ? (
        <View className="mt-4 border-t border-border pt-3">
          <Text className="font-inter-medium text-sm text-text-secondary">
            Current Funds (CAD)
          </Text>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={keepwellTokens.colors.textSecondary}
            accessibilityLabel="Current Funds"
            className="mt-2 w-full rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary"
          />
          <View className="mt-2 flex-row gap-2">
            <Pressable
              onPress={handleSave}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Save Current Funds"
              className={cn(
                "flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80",
                saving && "opacity-70",
              )}
            >
              {saving ? (
                <ActivityIndicator color={keepwellTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-sm text-white">Save</Text>
              )}
            </Pressable>
            <Pressable
              onPress={cancelEditing}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Cancel Current Funds edit"
              className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Cancel</Text>
            </Pressable>
          </View>
          {localError ? (
            <Text className="mt-2 font-inter-medium text-xs text-error">{localError}</Text>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
