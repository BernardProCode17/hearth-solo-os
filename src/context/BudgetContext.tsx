import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { getBudgetErrorMessage } from "@/lib/budgetRules";
import {
  createBill as createBillRequest,
  deleteBill as deleteBillRequest,
  fetchBills,
  markBillPaid as markBillPaidRequest,
  updateBill as updateBillRequest,
  type BillCreateInput,
  type BillUpdateInput,
} from "@/lib/bills";
import {
  createExpense as createExpenseRequest,
  deleteExpense as deleteExpenseRequest,
  fetchExpenses,
  updateExpense as updateExpenseRequest,
  type ExpenseCreateInput,
  type ExpenseUpdateInput,
} from "@/lib/expenses";
import { updateMonthlyIncome } from "@/lib/onboarding";
import type { BudgetBillRow, ExpenseRow } from "@/types/contracts";

export interface BudgetContextValue {
  bills: BudgetBillRow[];
  expenses: ExpenseRow[];
  /** Monthly income from `home_profile.monthly_income` (CAD, default 0). */
  monthlyIncome: number;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  pendingBillIds: string[];
  refresh: () => Promise<boolean>;
  setMonthlyIncome: (amount: number) => Promise<number>;
  markBillPaid: (bill: BudgetBillRow) => Promise<BudgetBillRow | null>;
  createBill: (input: BillCreateInput) => Promise<BudgetBillRow>;
  updateBill: (billId: string, patch: BillUpdateInput) => Promise<BudgetBillRow>;
  deleteBill: (billId: string) => Promise<void>;
  createExpense: (input: ExpenseCreateInput) => Promise<ExpenseRow>;
  updateExpense: (expenseId: string, patch: ExpenseUpdateInput) => Promise<ExpenseRow>;
  deleteExpense: (expenseId: string) => Promise<void>;
}

const BudgetContext = createContext<BudgetContextValue | undefined>(undefined);

/**
 * Shared budget state for Budget (#9), Today's Next upcoming bill slot, and
 * Calendar bill paid dots. Mark Paid updates `bills` + appends the logged
 * expense here, so every consumer reflects the change immediately.
 */
export function BudgetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus, profile } = useOnboarding();

  const profileIncome = profile?.monthly_income ?? 0;

  const [bills, setBills] = useState<BudgetBillRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [monthlyIncome, setMonthlyIncomeState] = useState(profileIncome);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingBillIds, setPendingBillIds] = useState<string[]>([]);
  const pendingRef = useRef<Set<string>>(new Set());

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    setMonthlyIncomeState(profileIncome);
  }, [profileIncome]);

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setBills([]);
      setExpenses([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchBills(user.id), fetchExpenses(user.id)])
      .then(([billRows, expenseRows]) => {
        if (!active) return;
        setBills(billRows);
        setExpenses(expenseRows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getBudgetErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      const [billRows, expenseRows] = await Promise.all([
        fetchBills(user.id),
        fetchExpenses(user.id),
      ]);
      setBills(billRows);
      setExpenses(expenseRows);
      return true;
    } catch (loadError) {
      setError(getBudgetErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const setBillPending = useCallback((billId: string, pending: boolean) => {
    if (pending) {
      pendingRef.current.add(billId);
      setPendingBillIds((current) =>
        current.includes(billId) ? current : [...current, billId],
      );
    } else {
      pendingRef.current.delete(billId);
      setPendingBillIds((current) => current.filter((id) => id !== billId));
    }
  }, []);

  const setMonthlyIncome = useCallback(
    async (amount: number): Promise<number> => {
      if (!user) {
        const message = "Sign in to save your income.";
        setActionError(message);
        throw new Error(message);
      }
      setActionError(null);
      try {
        const updated = await updateMonthlyIncome(user.id, amount);
        const nextIncome = updated.monthly_income ?? 0;
        setMonthlyIncomeState(nextIncome);
        return nextIncome;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const markBillPaid = useCallback(
    async (bill: BudgetBillRow): Promise<BudgetBillRow | null> => {
      if (!user) {
        const message = "Sign in to update bills.";
        setActionError(message);
        throw new Error(message);
      }
      if (pendingRef.current.has(bill.id)) return null;

      setActionError(null);
      setBillPending(bill.id, true);
      try {
        const result = await markBillPaidRequest(user.id, bill);
        setBills((current) =>
          current.map((item) => (item.id === result.bill.id ? result.bill : item)),
        );
        const paidExpense = result.expense;
        if (paidExpense) {
          setExpenses((current) => [paidExpense, ...current]);
        }
        return result.bill;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      } finally {
        setBillPending(bill.id, false);
      }
    },
    [user, setBillPending],
  );

  const createBill = useCallback(
    async (input: BillCreateInput): Promise<BudgetBillRow> => {
      if (!user) throw new Error("Sign in to manage bills.");
      setActionError(null);
      try {
        const created = await createBillRequest(user.id, input);
        setBills((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateBill = useCallback(
    async (billId: string, patch: BillUpdateInput): Promise<BudgetBillRow> => {
      if (!user) throw new Error("Sign in to manage bills.");
      setActionError(null);
      try {
        const updated = await updateBillRequest(user.id, billId, patch);
        setBills((current) =>
          current.map((bill) => (bill.id === updated.id ? updated : bill)),
        );
        return updated;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteBill = useCallback(
    async (billId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage bills.");
      setActionError(null);
      try {
        await deleteBillRequest(user.id, billId);
        setBills((current) => current.filter((bill) => bill.id !== billId));
        // Mirror the FK ON DELETE SET NULL locally.
        setExpenses((current) =>
          current.map((expense) =>
            expense.bill_id === billId ? { ...expense, bill_id: null } : expense,
          ),
        );
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createExpense = useCallback(
    async (input: ExpenseCreateInput): Promise<ExpenseRow> => {
      if (!user) throw new Error("Sign in to manage expenses.");
      setActionError(null);
      try {
        const created = await createExpenseRequest(user.id, input);
        setExpenses((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateExpense = useCallback(
    async (expenseId: string, patch: ExpenseUpdateInput): Promise<ExpenseRow> => {
      if (!user) throw new Error("Sign in to manage expenses.");
      setActionError(null);
      try {
        const updated = await updateExpenseRequest(user.id, expenseId, patch);
        setExpenses((current) =>
          current.map((expense) => (expense.id === updated.id ? updated : expense)),
        );
        return updated;
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteExpense = useCallback(
    async (expenseId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage expenses.");
      setActionError(null);
      try {
        await deleteExpenseRequest(user.id, expenseId);
        setExpenses((current) => current.filter((expense) => expense.id !== expenseId));
      } catch (mutationError) {
        const message = getBudgetErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<BudgetContextValue>(
    () => ({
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
      setMonthlyIncome,
      markBillPaid,
      createBill,
      updateBill,
      deleteBill,
      createExpense,
      updateExpense,
      deleteExpense,
    }),
    [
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
      setMonthlyIncome,
      markBillPaid,
      createBill,
      updateBill,
      deleteBill,
      createExpense,
      updateExpense,
      deleteExpense,
    ],
  );

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const context = useContext(BudgetContext);
  if (!context) {
    throw new Error("useBudget must be used within a BudgetProvider");
  }
  return context;
}
