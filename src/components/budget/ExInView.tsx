import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { getTaxSettingsFromProfile } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { buildExInSummary } from "@/lib/exInRules";
import { formatCAD } from "@/lib/formatCAD";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";

/**
 * ExIn section (v1.1.1, Budget tab): Income & Expense view — last month's
 * income, this month's estimated income (Work Tracker arrives in v1.2), and
 * actual expenses posted from Purchases + paid bills, with a last-month
 * expense comparison preview.
 */
export function ExInView() {
  const { user } = useAuth();
  const { expenses, monthlyIncome, setMonthlyIncome } = useBudget();
  const { profile } = useSafety();
  const taxSettings = getTaxSettingsFromProfile(profile);

  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState("");
  const [savingIncome, setSavingIncome] = useState(false);
  const [incomeError, setIncomeError] = useState<string | null>(null);

  const summary = buildExInSummary({
    monthlyIncome,
    expenses,
    todayIso: getLocalTodayIso(),
    taxSettings,
  });

  const startEditingIncome = () => {
    setIncomeDraft(monthlyIncome.toFixed(2));
    setIncomeError(null);
    setEditingIncome(true);
  };

  const cancelEditingIncome = () => {
    setEditingIncome(false);
    setIncomeError(null);
  };

  const handleSaveIncome = async () => {
    if (savingIncome) return;
    const parsed = Number(incomeDraft.trim().replace(/[$,\s]/g, ""));
    if (incomeDraft.trim().length === 0 || !Number.isFinite(parsed) || parsed < 0) {
      setIncomeError("Enter an income of 0 or more.");
      return;
    }
    setSavingIncome(true);
    setIncomeError(null);
    try {
      await setMonthlyIncome(parsed);
      setEditingIncome(false);
    } catch (error) {
      setIncomeError(error instanceof Error ? error.message : "Could not save your income.");
    } finally {
      setSavingIncome(false);
    }
  };

  const deltaLabel =
    summary.expensesDelta > 0
      ? `${formatCAD(summary.expensesDelta)} more than last month`
      : summary.expensesDelta < 0
        ? `${formatCAD(Math.abs(summary.expensesDelta))} less than last month`
        : "Same as last month";

  return (
    <View>
      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-semibold text-base text-text-primary">Income</Text>
          {user !== null && !editingIncome ? (
            <Pressable
              onPress={startEditingIncome}
              accessibilityRole="button"
              accessibilityLabel="Edit monthly income"
              hitSlop={8}
              className="flex-row items-center active:opacity-70"
            >
              <Ionicons name="pencil" size={13} color={hearthTokens.colors.primary} />
              <Text className="ml-1 font-inter-semibold text-xs text-primary">Edit income</Text>
            </Pressable>
          ) : null}
        </View>

        <View className="mt-3 border-t border-border pt-3">
          <Text className="font-inter-medium text-xs text-text-secondary">
            Last month&apos;s total income
          </Text>
          <Text className="mt-1 font-inter-bold text-xl text-text-primary">
            {formatCAD(summary.lastMonthIncome)}
          </Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            From your monthly income setting.
          </Text>
        </View>

        <View className="mt-3 border-t border-border pt-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-medium text-xs text-text-secondary">
              This month&apos;s estimated income
            </Text>
            <Badge label="v1.2 Work" tone="primary" />
          </View>
          <Text className="mt-1 font-inter-bold text-xl text-text-primary">
            {formatCAD(summary.thisMonthEstimatedIncome)}
          </Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            Add a job in Work to estimate — Work Tracker arrives in v1.2.
          </Text>
        </View>

        <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
          Tax preset: {summary.taxPresetLabel}
        </Text>

        {editingIncome ? (
          <View className="mt-4 border-t border-border pt-3">
            <Text className="font-inter-medium text-sm text-text-secondary">
              Monthly income (CAD)
            </Text>
            <View className="mt-2 flex-row items-center gap-2">
              <TextInput
                value={incomeDraft}
                onChangeText={setIncomeDraft}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={hearthTokens.colors.textSecondary}
                accessibilityLabel="Monthly income"
                className="flex-1 rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary"
              />
              <Pressable
                onPress={handleSaveIncome}
                disabled={savingIncome}
                accessibilityRole="button"
                accessibilityLabel="Save income"
                className={cn(
                  "items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                  savingIncome && "opacity-70",
                )}
              >
                {savingIncome ? (
                  <ActivityIndicator color={hearthTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-sm text-white">Save</Text>
                )}
              </Pressable>
              <Pressable
                onPress={cancelEditingIncome}
                disabled={savingIncome}
                accessibilityRole="button"
                accessibilityLabel="Cancel income edit"
                className="items-center justify-center rounded-xl border border-border-strong bg-surface px-3 py-2.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-primary">Cancel</Text>
              </Pressable>
            </View>
            {incomeError ? (
              <Text className="mt-2 font-inter-medium text-xs text-error">{incomeError}</Text>
            ) : null}
          </View>
        ) : null}
      </Card>

      <Card className="mt-4">
        <Text className="font-inter-semibold text-base text-text-primary">Expenses</Text>
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Actual expenses posted from Purchases marked bought and paid bills.
        </Text>

        <View className="mt-3 flex-row">
          <View className="flex-1 pr-2">
            <Text className="font-inter-medium text-xs text-text-secondary">
              Actual expenses this month
            </Text>
            <Text className="mt-1 font-inter-bold text-base text-text-primary">
              {formatCAD(summary.thisMonthExpenses)}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="font-inter-medium text-xs text-text-secondary">
              Last month&apos;s actual expenses
            </Text>
            <Text className="mt-1 font-inter-bold text-base text-text-primary">
              {formatCAD(summary.lastMonthExpenses)}
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
          <Text className="flex-1 font-inter-medium text-xs text-text-secondary">
            vs. last month
          </Text>
          <Text
            className={cn(
              "font-inter-semibold text-sm",
              summary.expensesDelta > 0
                ? "text-error"
                : summary.expensesDelta < 0
                  ? "text-success"
                  : "text-text-secondary",
            )}
          >
            {deltaLabel}
          </Text>
        </View>
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          Preview comparing this month so far with last month.
        </Text>
      </Card>
    </View>
  );
}
