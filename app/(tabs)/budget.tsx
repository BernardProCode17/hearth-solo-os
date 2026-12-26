import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";

import { BillRow } from "@/components/budget/BillRow";
import { ExInView } from "@/components/budget/ExInView";
import { ExpenseFilterSheet } from "@/components/budget/ExpenseFilterSheet";
import { ExpenseFormModal, type ExpenseSavePayload } from "@/components/budget/ExpenseFormModal";
import { ExpenseItem } from "@/components/budget/ExpenseItem";
import { FundView } from "@/components/budget/FundView";
import { BuyingView } from "@/components/buying/BuyingView";
import { EmptyState, GroupedCard, InlineError, ScreenHeader, SegmentedControl } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useI18n } from "@/context/LanguageContext";
import { getTaxSettingsFromProfile, usePurchases } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { selectBudgetBills } from "@/lib/budgetRules";
import { cn } from "@/lib/cn";
import {
  DEFAULT_EXPENSE_FILTER,
  countActiveExpenseFilters,
  filterExpenses,
  getExpenseCategoriesInUse,
  isExpenseFilterActive,
  summarizeExpenses,
  type ExpenseFilterState,
} from "@/lib/expenseRules";
import { formatCAD } from "@/lib/formatCAD";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { getLocalTodayIso } from "@/lib/taskRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { BudgetBillRow, ExpenseRow } from "@/types/contracts";

/** Rows shown in the History list before the "showing N of M" note. */
const EXPENSE_HISTORY_LIMIT = 20;

type BudgetSection = "fund" | "exin" | "purchases";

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
    createExpense,
    updateExpense,
    deleteExpense,
  } = useBudget();
  const { refresh: refreshPurchases, refreshing: purchasesRefreshing } = usePurchases();
  const { refresh: refreshConsumables } = useConsumables();
  const { profile: safetyProfile } = useSafety();
  const { t } = useI18n();
  const taxSettings = getTaxSettingsFromProfile(safetyProfile);
  const sectionOptions: { value: BudgetSection; label: string }[] = [
    { value: "fund", label: t("budget.tabFund") },
    { value: "exin", label: t("budget.tabExIn") },
    { value: "purchases", label: t("budget.tabPurchases") },
  ];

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
  /** v1.9.0 (Batch 3): History filter + Add/Edit expense modal. */
  const [expenseFilter, setExpenseFilter] = useState<ExpenseFilterState>(DEFAULT_EXPENSE_FILTER);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);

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
  const categoriesInUse = getExpenseCategoriesInUse(expenses);
  const filteredExpenses = filterExpenses(expenses, expenseFilter, todayIso);
  const visibleExpenses = filteredExpenses.slice(0, EXPENSE_HISTORY_LIMIT);
  const expenseSummary = summarizeExpenses(filteredExpenses);
  const filterActive = isExpenseFilterActive(expenseFilter);
  const activeFilterCount = countActiveExpenseFilters(expenseFilter);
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

  const openEditExpense = (expense: ExpenseRow) => {
    setEditingExpense(expense);
    setExpenseModalVisible(true);
  };

  const handleExpenseSubmit = async (payload: ExpenseSavePayload, expenseId: string | null) => {
    if (expenseId) {
      await updateExpense(expenseId, payload);
      return;
    }
    await createExpense(payload);
  };

  const handleExpenseDelete = async (expense: ExpenseRow) => {
    await deleteExpense(expense.id);
  };

  const resetExpenseFilters = () => setExpenseFilter(DEFAULT_EXPENSE_FILTER);

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title={t("budget.title")} />

      <View className="px-4 pt-4">
        <SegmentedControl options={sectionOptions} value={section} onChange={setSection} />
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
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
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
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          </View>
        ) : section === "fund" ? (
          <>
            <FundView />

            <View className="mt-6">
              <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                {t("budget.upcomingBills")}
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
                  title={t("budget.noBills")}
                  description={t("budget.noBillsDesc")}
                  className="py-6"
                />
              )}
            </View>
          </>
        ) : (
          <>
            <ExInView />

            <View className="mt-6">
              <View className="mb-2 flex-row items-center justify-between">
                <Text className="font-inter-semibold text-sm text-text-secondary">
                  {t("budget.expenseHistory")}
                </Text>
                <Pressable
                  onPress={() => setFilterSheetVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Filter expense history"
                  hitSlop={6}
                  className={cn(
                    "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                    filterActive ? "border-primary bg-primary-soft" : "border-border bg-surface",
                  )}
                >
                  <Ionicons
                    name="options-outline"
                    size={14}
                    color={filterActive ? keepwellTokens.colors.primary : keepwellTokens.colors.textSecondary}
                  />
                  <Text
                    className={cn(
                      "ml-1.5 font-inter-semibold text-xs",
                      filterActive ? "text-primary" : "text-text-secondary",
                    )}
                  >
                    {activeFilterCount > 0
                      ? `${t("common.filter")} (${activeFilterCount})`
                      : t("common.filter")}
                  </Text>
                </Pressable>
              </View>

              {filteredExpenses.length > 0 ? (
                <View className="mb-3 flex-row rounded-xl border border-border bg-surface px-3 py-2.5">
                  <View className="flex-1 pr-3">
                    <Text className="font-inter-medium text-[11px] text-text-secondary">
                      {t("budget.purchased")}
                    </Text>
                    <Text
                      style={tabularNums}
                      className="mt-0.5 font-inter-bold text-base text-text-primary"
                    >
                      {formatCAD(expenseSummary.purchasedTotal)}
                    </Text>
                  </View>
                  <View className="flex-1 border-l border-border pl-3">
                    <Text className="font-inter-medium text-[11px] text-text-secondary">
                      {t("budget.planned")}
                    </Text>
                    <Text
                      style={tabularNums}
                      className="mt-0.5 font-inter-bold text-base text-warning"
                    >
                      {formatCAD(expenseSummary.plannedTotal)}
                    </Text>
                  </View>
                </View>
              ) : null}

              {visibleExpenses.length > 0 ? (
                <GroupedCard>
                  {visibleExpenses.map((expense, index) => (
                    <ExpenseItem
                      key={expense.id}
                      expense={expense}
                      todayIso={todayIso}
                      divider={index > 0}
                      taxSettings={taxSettings}
                      pending={markingExpenseIds.includes(expense.id)}
                      onPress={() => openEditExpense(expense)}
                      onMarkPurchased={() => handleMarkPurchased(expense.id)}
                    />
                  ))}
                </GroupedCard>
              ) : expenses.length > 0 ? (
                <EmptyState
                  icon="options-outline"
                  title={t("budget.noExpenseMatch")}
                  description={t("budget.noExpenseMatchDesc")}
                  actionLabel={t("budget.clearFilters")}
                  onAction={resetExpenseFilters}
                  className="py-6"
                />
              ) : (
                <EmptyState
                  icon="card-outline"
                  title={t("budget.noExpenses")}
                  description={t("budget.noExpensesDesc")}
                  className="py-6"
                />
              )}
              {filteredExpenses.length > visibleExpenses.length ? (
                <Text className="mt-3 text-center font-inter-regular text-xs text-text-secondary">
                  Showing the {visibleExpenses.length} most recent of {filteredExpenses.length}{" "}
                  matching expenses.
                </Text>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <ExpenseFilterSheet
        visible={filterSheetVisible}
        filter={expenseFilter}
        onChange={setExpenseFilter}
        categoriesInUse={categoriesInUse}
        hasActiveFilters={filterActive}
        onReset={resetExpenseFilters}
        onClose={() => setFilterSheetVisible(false)}
      />

      <ExpenseFormModal
        visible={expenseModalVisible}
        expense={editingExpense}
        todayIso={todayIso}
        taxSettings={taxSettings}
        onClose={() => {
          setExpenseModalVisible(false);
          setEditingExpense(null);
        }}
        onSubmit={handleExpenseSubmit}
        onDelete={handleExpenseDelete}
      />
    </View>
  );
}
