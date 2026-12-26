import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Card } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { getTaxSettingsFromProfile } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { useWork } from "@/context/WorkContext";
import { cn } from "@/lib/cn";
import { buildExInSummary } from "@/lib/exInRules";
import { formatCAD } from "@/lib/formatCAD";
import { getLocalTodayIso } from "@/lib/taskRules";
import { formatHours } from "@/lib/workRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

/**
 * ExIn section (Budget tab, v1.5 UI 2): two-column Income card (Last mo |
 * Est. this mo from Work) and two-column Expenses card (This mo | Last mo with
 * a compact delta chip). Same pure ExIn math — no calculation changes.
 */
export function ExInView() {
  const { user } = useAuth();
  const { expenses, monthlyIncome, setMonthlyIncome } = useBudget();
  const { profile } = useSafety();
  const { jobs, shifts, incomeEntries } = useWork();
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
    jobs,
    shifts,
    incomeEntries,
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
      ? `+${formatCAD(summary.expensesDelta)} vs. last mo`
      : summary.expensesDelta < 0
        ? `-${formatCAD(Math.abs(summary.expensesDelta))} vs. last mo`
        : "Same as last month";

  const workDetail = summary.workTrackerAvailable
    ? `Gross ${formatCAD(summary.thisMonthGrossIncome)} · Deductions & taxes ${formatCAD(summary.thisMonthDeductionsAndTaxes)} · ${formatHours(summary.thisMonthHours)} across ${summary.activeJobCount} active ${summary.activeJobCount === 1 ? "job" : "jobs"}.`
    : "Add a job in Work to estimate your income from logged shifts.";
  const otherIncomeDetail =
    summary.thisMonthOtherIncome > 0
      ? `Includes ${formatCAD(summary.thisMonthOtherIncome)} other income this month.`
      : null;
  const lastMonthSourceLabel =
    summary.lastMonthIncomeSource === "work"
      ? "Work gross"
      : summary.lastMonthIncomeSource === "other"
        ? "Other income"
        : summary.lastMonthOtherIncome > 0
          ? "Income setting + other"
          : "Income setting";

  const deltaChipClassName =
    summary.expensesDelta > 0
      ? "bg-error-soft text-error"
      : summary.expensesDelta < 0
        ? "bg-success-soft text-success"
        : "bg-surface-secondary text-text-secondary";

  return (
    <View>
      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-medium text-xs text-text-secondary">Income</Text>
          {user !== null && !editingIncome && summary.lastMonthIncomeSource === "manual" ? (
            <Pressable
              onPress={startEditingIncome}
              accessibilityRole="button"
              accessibilityLabel="Edit monthly income"
              hitSlop={8}
              className="flex-row items-center active:opacity-70"
            >
              <Ionicons name="pencil" size={13} color={keepwellTokens.colors.primary} />
              <Text className="ml-1 font-inter-semibold text-xs text-primary">Edit income</Text>
            </Pressable>
          ) : null}
        </View>

        <View className="mt-3 flex-row">
          <View className="flex-1 pr-3">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Last mo</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-xl text-text-primary"
            >
              {formatCAD(summary.lastMonthIncome)}
            </Text>
            <Text
              className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
              numberOfLines={1}
            >
              {lastMonthSourceLabel}
            </Text>
          </View>
          <View className="flex-1 border-l border-border pl-3">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Est. this mo</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-xl text-text-primary"
            >
              {formatCAD(summary.thisMonthEstimatedIncome)}
            </Text>
            <Text
              className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
              numberOfLines={1}
            >
              {summary.workTrackerAvailable ? "Net take-home" : "No Work data yet"}
            </Text>
          </View>
        </View>

        <Text className="mt-3 font-inter-regular text-[11px] text-text-secondary">
          {workDetail}
        </Text>
        {otherIncomeDetail ? (
          <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
            {otherIncomeDetail}
          </Text>
        ) : null}

        <Pressable
          onPress={() =>
            router.push(
              summary.workTrackerAvailable
                ? { pathname: "/work", params: { log: "1" } }
                : "/work",
            )
          }
          accessibilityRole="button"
          accessibilityLabel={summary.workTrackerAvailable ? "Log shift in Work" : "Set up Work"}
          hitSlop={6}
          className="mt-3 flex-row items-center self-start py-1 active:opacity-70"
        >
          <Ionicons name="briefcase-outline" size={14} color={keepwellTokens.colors.primary} />
          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
            {summary.workTrackerAvailable ? "Log shift in Work" : "Set up Work"}
          </Text>
        </Pressable>

        {editingIncome ? (
          <View className="mt-3 border-t border-border pt-3">
            <Text className="font-inter-medium text-sm text-text-secondary">
              Monthly income (CAD)
            </Text>
            <TextInput
              value={incomeDraft}
              onChangeText={setIncomeDraft}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={keepwellTokens.colors.textSecondary}
              accessibilityLabel="Monthly income"
              className="mt-2 w-full rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary"
            />
            <View className="mt-2 flex-row gap-2">
              <Pressable
                onPress={handleSaveIncome}
                disabled={savingIncome}
                accessibilityRole="button"
                accessibilityLabel="Save income"
                className={cn(
                  "flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80",
                  savingIncome && "opacity-70",
                )}
              >
                {savingIncome ? (
                  <ActivityIndicator color={keepwellTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-sm text-white">Save</Text>
                )}
              </Pressable>
              <Pressable
                onPress={cancelEditingIncome}
                disabled={savingIncome}
                accessibilityRole="button"
                accessibilityLabel="Cancel income edit"
                className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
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
        <Text className="font-inter-medium text-xs text-text-secondary">Expenses</Text>
        <View className="mt-3 flex-row">
          <View className="flex-1 pr-3">
            <Text className="font-inter-medium text-[11px] text-text-secondary">This mo</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-xl text-text-primary"
            >
              {formatCAD(summary.thisMonthExpenses)}
            </Text>
          </View>
          <View className="flex-1 border-l border-border pl-3">
            <Text className="font-inter-medium text-[11px] text-text-secondary">Last mo</Text>
            <Text
              style={tabularNums}
              className="mt-0.5 font-inter-bold text-xl text-text-primary"
            >
              {formatCAD(summary.lastMonthExpenses)}
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row">
          <View
            className={cn(
              "flex-row items-center self-start rounded-full px-2.5 py-1",
              deltaChipClassName,
            )}
          >
            <Text
              numberOfLines={1}
              style={[tabularNums, { flexShrink: 1 }]}
              className={cn(
                "font-inter-semibold text-xs",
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
        </View>
        <Text className="mt-2 font-inter-regular text-[11px] text-text-secondary">
          Actual expenses posted from Purchases marked bought and paid bills.
        </Text>
      </Card>
    </View>
  );
}
