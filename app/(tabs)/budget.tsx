import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";

import { BillRow } from "@/components/budget/BillRow";
import { BudgetSummaryCard } from "@/components/budget/BudgetSummaryCard";
import { ExpenseItem } from "@/components/budget/ExpenseItem";
import { EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import {
  calculateBudgetSummary,
  selectBudgetBills,
  selectRecentExpenses,
} from "@/lib/budgetRules";
import { formatMonthTitle, getMonthKeyFromIso } from "@/lib/calendarRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { BudgetBillRow } from "@/types/contracts";

/**
 * Budget (#9): monthly CAD summary (Income / Spent / Remaining), Upcoming
 * Bills with Mark Paid → green ✓ Paid badge, and Recent Expenses.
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

  const todayIso = getLocalTodayIso();
  const monthKey = getMonthKeyFromIso(todayIso);
  const monthLabel = formatMonthTitle(
    Number(todayIso.slice(0, 4)),
    Number(todayIso.slice(5, 7)),
  );

  const summary = calculateBudgetSummary(monthlyIncome, expenses, monthKey);
  const billOccurrences = selectBudgetBills(bills, todayIso);
  const recentExpenses = selectRecentExpenses(expenses, 5);

  const handleMarkPaid = (bill: BudgetBillRow) => {
    void markBillPaid(bill).catch(() => undefined);
  };

  const handleSaveIncome = async (amount: number) => {
    await setMonthlyIncome(amount);
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Budget" />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 }}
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

        <BudgetSummaryCard
          monthLabel={monthLabel}
          income={summary.income}
          spent={summary.spent}
          remaining={summary.remaining}
          canEditIncome={user !== null}
          onSaveIncome={handleSaveIncome}
        />

        {loading && bills.length === 0 && expenses.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : (
          <>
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

            <View className="mt-6">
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
                  description="Expenses and bill payments show up here."
                  className="py-6"
                />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
