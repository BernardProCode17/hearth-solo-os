import { useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { BillRow } from "@/components/budget/BillRow";
import { BudgetSummaryCard } from "@/components/budget/BudgetSummaryCard";
import { ExpenseItem } from "@/components/budget/ExpenseItem";
import { BuyingView } from "@/components/buying/BuyingView";
import { EmptyState, InlineError, ScreenHeader, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { usePurchases } from "@/context/PurchasesContext";
import {
  calculateBudgetSummary,
  selectBudgetBills,
  selectRecentExpenses,
} from "@/lib/budgetRules";
import { formatMonthTitle, getMonthKeyFromIso } from "@/lib/calendarRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { BudgetBillRow } from "@/types/contracts";

type BudgetSection = "budget" | "expenses" | "buying";

const SECTION_OPTIONS: { value: BudgetSection; label: string }[] = [
  { value: "budget", label: "Budget" },
  { value: "expenses", label: "Expenses" },
  { value: "buying", label: "Buying" },
];

function parseSectionParam(value: string | undefined): BudgetSection | null {
  if (value === "budget" || value === "expenses" || value === "buying") return value;
  return null;
}

/**
 * Budget (#9): 3-button segmented switcher — Budget (monthly CAD summary +
 * Upcoming bills + Mark Paid), Expenses (recent expenses), and Buying /
 * Purchase List (v1.1, kept inside the Budget tab — no separate route).
 */
export default function BudgetScreen() {
  const { user } = useAuth();
  const {
    bills,
    expenses,
    monthlyIncome,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    pendingBillIds,
    refresh,
    markBillPaid,
    setMonthlyIncome,
  } = useBudget();
  const { refresh: refreshPurchases, refreshing: purchasesRefreshing } = usePurchases();
  const { refresh: refreshConsumables } = useConsumables();

  const params = useLocalSearchParams<{ section?: string; add?: string }>();
  const sectionParam = Array.isArray(params.section) ? params.section[0] : params.section;
  const addParam = Array.isArray(params.add) ? params.add[0] : params.add;

  const [section, setSection] = useState<BudgetSection>(
    () => parseSectionParam(sectionParam) ?? "budget",
  );
  const [autoOpenAdd, setAutoOpenAdd] = useState(
    () => sectionParam === "buying" && typeof addParam === "string" && addParam.length > 0,
  );

  useEffect(() => {
    const next = parseSectionParam(sectionParam);
    if (next === null) return;
    setSection(next);
    if (next === "buying" && typeof addParam === "string" && addParam.length > 0) {
      setAutoOpenAdd(true);
    }
  }, [sectionParam, addParam]);

  const todayIso = getLocalTodayIso();
  const monthKey = getMonthKeyFromIso(todayIso);
  const monthLabel = formatMonthTitle(
    Number(todayIso.slice(0, 4)),
    Number(todayIso.slice(5, 7)),
  );

  const summary = calculateBudgetSummary(monthlyIncome, expenses, monthKey);
  const billOccurrences = selectBudgetBills(bills, todayIso);
  const recentExpenses = selectRecentExpenses(expenses, 5);
  const loadingBudget = loading && bills.length === 0 && expenses.length === 0;

  const handleMarkPaid = (bill: BudgetBillRow) => {
    void markBillPaid(bill).catch(() => undefined);
  };

  const handleSaveIncome = async (amount: number) => {
    await setMonthlyIncome(amount);
  };

  const handleRefresh = () => {
    void Promise.all([refresh(), refreshPurchases(), refreshConsumables()]);
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Budget" />

      <View className="px-4 pt-4">
        <SegmentedControl options={SECTION_OPTIONS} value={section} onChange={setSection} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || purchasesRefreshing}
            onRefresh={handleRefresh}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mb-4"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-4" />
        ) : null}

        {section === "buying" ? (
          <BuyingView autoOpenAdd={autoOpenAdd} onAutoAddHandled={() => setAutoOpenAdd(false)} />
        ) : loadingBudget ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : section === "budget" ? (
          <>
            <BudgetSummaryCard
              monthLabel={monthLabel}
              income={summary.income}
              spent={summary.spent}
              remaining={summary.remaining}
              canEditIncome={user !== null}
              onSaveIncome={handleSaveIncome}
            />

            <View className="mt-6">
              <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                Upcoming bills
              </Text>
              {billOccurrences.length > 0 ? (
                <View className="gap-3">
                  {billOccurrences.map(({ bill, dueDate }) => (
                    <BillRow
                      key={bill.id}
                      bill={bill}
                      todayIso={todayIso}
                      dueDate={dueDate}
                      pending={pendingBillIds.includes(bill.id)}
                      onMarkPaid={() => handleMarkPaid(bill)}
                    />
                  ))}
                </View>
              ) : (
                <EmptyState
                  icon="receipt-outline"
                  title="No bills yet"
                  description="Add bills from Quick Create (+) and mark them paid here."
                  className="py-6"
                />
              )}
            </View>
          </>
        ) : (
          <View>
            <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
              Recent expenses
            </Text>
            {recentExpenses.length > 0 ? (
              <View className="gap-3">
                {recentExpenses.map((expense) => (
                  <ExpenseItem key={expense.id} expense={expense} todayIso={todayIso} />
                ))}
              </View>
            ) : (
              <EmptyState
                icon="card-outline"
                title="No expenses yet"
                description="Expenses, bill payments, and bought purchases show up here."
                className="py-6"
              />
            )}
            {expenses.length > recentExpenses.length ? (
              <Text className="mt-3 text-center font-inter-regular text-xs text-text-secondary">
                Showing the {recentExpenses.length} most recent of {expenses.length} expenses.
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
