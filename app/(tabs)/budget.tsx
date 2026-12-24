import { useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { BillRow } from "@/components/budget/BillRow";
import { ExInView } from "@/components/budget/ExInView";
import { ExpenseItem } from "@/components/budget/ExpenseItem";
import { FundView } from "@/components/budget/FundView";
import { BuyingView } from "@/components/buying/BuyingView";
import { EmptyState, GroupedCard, InlineError, ScreenHeader, SegmentedControl } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { usePurchases } from "@/context/PurchasesContext";
import { selectBudgetBills, selectRecentExpenses } from "@/lib/budgetRules";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { BudgetBillRow } from "@/types/contracts";

type BudgetSection = "fund" | "exin" | "purchases";

const SECTION_OPTIONS: { value: BudgetSection; label: string }[] = [
  { value: "fund", label: "Fund" },
  { value: "exin", label: "ExIn" },
  { value: "purchases", label: "Purchases" },
];

function parseSectionParam(value: string | undefined): BudgetSection | null {
  if (value === "fund" || value === "exin" || value === "purchases") return value;
  // Legacy aliases from v1.1 deep links.
  if (value === "budget") return "fund";
  if (value === "expenses") return "exin";
  if (value === "buying") return "purchases";
  return null;
}

/**
 * Budget tab (v1.1.1): 3-button segmented switcher — **Fund** (Current Funds
 * − Planned Spend = Projected Leftover + Upcoming bills), **ExIn** (Income &
 * Expense view + recent expenses), **Purchases** (Purchase List, inside this
 * tab — no separate route).
 */
export default function BudgetScreen() {
  const {
    bills,
    expenses,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    pendingBillIds,
    refresh,
    markBillPaid,
    updateExpense,
  } = useBudget();
  const { refresh: refreshPurchases, refreshing: purchasesRefreshing } = usePurchases();
  const { refresh: refreshConsumables } = useConsumables();

  const params = useLocalSearchParams<{ section?: string; add?: string }>();
  const sectionParam = Array.isArray(params.section) ? params.section[0] : params.section;
  const addParam = Array.isArray(params.add) ? params.add[0] : params.add;

  const [section, setSection] = useState<BudgetSection>(
    () => parseSectionParam(sectionParam) ?? "fund",
  );
  const [autoOpenAdd, setAutoOpenAdd] = useState(
    () => parseSectionParam(sectionParam) === "purchases" && typeof addParam === "string" && addParam.length > 0,
  );
  /** v1.8.0: planned expenses being marked purchased (deducts Current Funds once). */
  const [markingExpenseIds, setMarkingExpenseIds] = useState<string[]>([]);

  useEffect(() => {
    const next = parseSectionParam(sectionParam);
    if (next === null) return;
    setSection(next);
    if (next === "purchases" && typeof addParam === "string" && addParam.length > 0) {
      setAutoOpenAdd(true);
    }
  }, [sectionParam, addParam]);

  const todayIso = getLocalTodayIso();
  const billOccurrences = selectBudgetBills(bills, todayIso);
  const recentExpenses = selectRecentExpenses(expenses, 5);
  const loadingBudget = loading && bills.length === 0 && expenses.length === 0;

  const handleMarkPaid = (bill: BudgetBillRow) => {
    void markBillPaid(bill).catch(() => undefined);
  };

  const handleMarkPurchased = (expenseId: string) => {
    setMarkingExpenseIds((current) =>
      current.includes(expenseId) ? current : [...current, expenseId],
    );
    void updateExpense(expenseId, { status: "purchased" })
      .catch(() => undefined)
      .finally(() =>
        setMarkingExpenseIds((current) => current.filter((id) => id !== expenseId)),
      );
  };

  const handleRefresh = () => {
    void Promise.all([refresh(), refreshPurchases(), refreshConsumables()]);
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Budget" />

      <View className="px-4 pt-4">
        <SegmentedControl options={SECTION_OPTIONS} value={section} onChange={setSection} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={KEYBOARD_DISMISS_MODE}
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

        {section === "purchases" ? (
          <BuyingView autoOpenAdd={autoOpenAdd} onAutoAddHandled={() => setAutoOpenAdd(false)} />
        ) : loadingBudget ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : section === "fund" ? (
          <>
            <FundView />

            <View className="mt-6">
              <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                Upcoming bills
              </Text>
              {billOccurrences.length > 0 ? (
                <GroupedCard>
                  {billOccurrences.map(({ bill, dueDate }, index) => (
                    <BillRow
                      key={bill.id}
                      bill={bill}
                      todayIso={todayIso}
                      dueDate={dueDate}
                      pending={pendingBillIds.includes(bill.id)}
                      divider={index > 0}
                      onMarkPaid={() => handleMarkPaid(bill)}
                    />
                  ))}
                </GroupedCard>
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
          <>
            <ExInView />

            <View className="mt-6">
              <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                Recent expenses
              </Text>
              {recentExpenses.length > 0 ? (
                <GroupedCard>
                  {recentExpenses.map((expense, index) => (
                    <ExpenseItem
                      key={expense.id}
                      expense={expense}
                      todayIso={todayIso}
                      divider={index > 0}
                      pending={markingExpenseIds.includes(expense.id)}
                      onMarkPurchased={() => handleMarkPurchased(expense.id)}
                    />
                  ))}
                </GroupedCard>
              ) : (
                <EmptyState
                  icon="card-outline"
                  title="No expenses yet"
                  description="Expenses, bill payments, and bought purchases show up here — planned ones keep a Planned tag until you mark them purchased."
                  className="py-6"
                />
              )}
              {expenses.length > recentExpenses.length ? (
                <Text className="mt-3 text-center font-inter-regular text-xs text-text-secondary">
                  Showing the {recentExpenses.length} most recent of {expenses.length} expenses.
                </Text>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
