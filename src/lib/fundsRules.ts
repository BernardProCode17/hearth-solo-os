/**
 * Pure Fund (Current Funds) rules for the Budget tab: unpaid-bills total and
 * the Current Funds − Planned Spend = Projected Leftover overview.
 * Integer-cent math, zero runtime dependencies.
 */

export interface FundBillLike {
  amount: number;
  is_paid: boolean;
}

export interface FundsOverview {
  currentFunds: number;
  /** Planned Purchases estimated total (incl. tax). */
  plannedPurchases: number;
  /** Planned (not-yet-paid) expenses total (v1.8.0, expenses.status = planned). */
  plannedExpenses: number;
  /** Sum of unpaid bill amounts. */
  unpaidBills: number;
  /** Planned Spend = planned purchases + planned expenses + unpaid bills. */
  plannedSpend: number;
  /** Projected Leftover = Current Funds − Planned Spend (may be negative). */
  projectedLeftover: number;
}

function toCents(value: number): number {
  return Math.round(value * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/** Sum of unpaid bill amounts (paid bills skipped), rounded to cents. */
export function getUnpaidBillsTotal(bills: FundBillLike[]): number {
  const cents = bills.reduce((sum, bill) => sum + (bill.is_paid ? 0 : toCents(bill.amount)), 0);
  return fromCents(cents);
}

/** Live Fund calculation: Current Funds − Planned Spend = Projected Leftover. */
export function buildFundsOverview(input: {
  currentFunds: number;
  plannedPurchases: number;
  /** v1.8.0: planned (not-yet-paid) expenses total; omitted = 0. */
  plannedExpenses?: number;
  bills: FundBillLike[];
}): FundsOverview {
  const currentCents = toCents(Number.isFinite(input.currentFunds) ? input.currentFunds : 0);
  const plannedPurchasesCents = toCents(
    Number.isFinite(input.plannedPurchases) ? Math.max(0, input.plannedPurchases) : 0,
  );
  const plannedExpensesRaw = input.plannedExpenses ?? 0;
  const plannedExpensesCents = toCents(
    Number.isFinite(plannedExpensesRaw) ? Math.max(0, plannedExpensesRaw) : 0,
  );
  const unpaidBillsCents = toCents(getUnpaidBillsTotal(input.bills));
  const plannedSpendCents = plannedPurchasesCents + plannedExpensesCents + unpaidBillsCents;

  return {
    currentFunds: fromCents(currentCents),
    plannedPurchases: fromCents(plannedPurchasesCents),
    plannedExpenses: fromCents(plannedExpensesCents),
    unpaidBills: fromCents(unpaidBillsCents),
    plannedSpend: fromCents(plannedSpendCents),
    projectedLeftover: fromCents(currentCents - plannedSpendCents),
  };
}
