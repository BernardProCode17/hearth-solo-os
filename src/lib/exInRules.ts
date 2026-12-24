import {
  calculateBudgetSummary,
  getMonthKeyFromIso,
  shiftMonthKey,
  type ExpenseLike,
} from "@/lib/budgetRules";
import {
  getIncomeEntriesForMonth,
  sumIncomeEntries,
  type IncomeEntryLike,
} from "@/lib/incomeRules";
import type { TaxSettings } from "@/lib/taxPresets";
import { buildWorkSummary, type JobLike, type ShiftLike } from "@/lib/workRules";
import type { IsoDate } from "@/types/contracts";

/**
 * Pure ExIn (Income & Expense) rules for the Budget tab: last month's income
 * (Work gross when last month has work data, else the saved monthly income
 * setting), this month's estimated net take-home from the v1.2 Work Tracker
 * (all active jobs' logged shifts + deductions/taxes), other / jobless income
 * from `income_entries` (v1.9.0), and actual expenses vs last month. Zero
 * runtime dependencies beyond the other pure rule modules.
 */

export type ExInIncomeSource = "work" | "manual" | "other";

export interface ExInSummary {
  currentMonthKey: string;
  lastMonthKey: string;
  /** Last month's total income (Work gross when available, else the saved setting + other income). */
  lastMonthIncome: number;
  /** Where `lastMonthIncome` came from. */
  lastMonthIncomeSource: ExInIncomeSource;
  /** Estimated net take-home this month (Work net + other income). */
  thisMonthEstimatedIncome: number;
  /** Gross work income this month (before deductions/taxes). */
  thisMonthGrossIncome: number;
  /** Total deductions & taxes this month (income tax + % deductions + fixed). */
  thisMonthDeductionsAndTaxes: number;
  thisMonthHours: number;
  thisMonthShiftCount: number;
  activeJobCount: number;
  /** True once at least one active job exists in Work. */
  workTrackerAvailable: boolean;
  /** Other / jobless income received this month (`income_entries`, v1.9.0). */
  thisMonthOtherIncome: number;
  /** Other / jobless income received last month (`income_entries`, v1.9.0). */
  lastMonthOtherIncome: number;
  /** Actual expenses posted this month (purchases bought + paid bills + manual expenses). */
  thisMonthExpenses: number;
  /** Actual expenses for last month (comparison preview). */
  lastMonthExpenses: number;
  /** thisMonthExpenses − lastMonthExpenses (positive = spending more). */
  expensesDelta: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function buildExInSummary(input: {
  monthlyIncome: number;
  expenses: ExpenseLike[];
  todayIso: IsoDate;
  taxSettings: TaxSettings;
  jobs?: JobLike[];
  shifts?: ShiftLike[];
  /** Other / jobless income entries (v1.9.0). */
  incomeEntries?: IncomeEntryLike[];
}): ExInSummary {
  const currentMonthKey = getMonthKeyFromIso(input.todayIso);
  const lastMonthKey = shiftMonthKey(currentMonthKey, -1);

  const thisMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, currentMonthKey);
  const lastMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, lastMonthKey);

  const thisMonthExpenses = round2(thisMonth.spent);
  const lastMonthExpenses = round2(lastMonth.spent);
  const safeIncome = Number.isFinite(input.monthlyIncome) ? Math.max(0, input.monthlyIncome) : 0;

  const incomeEntries = input.incomeEntries ?? [];
  const thisMonthOtherIncome = sumIncomeEntries(
    getIncomeEntriesForMonth(incomeEntries, currentMonthKey),
  );
  const lastMonthOtherIncome = sumIncomeEntries(
    getIncomeEntriesForMonth(incomeEntries, lastMonthKey),
  );

  const work = buildWorkSummary({
    jobs: input.jobs ?? [],
    shifts: input.shifts ?? [],
    todayIso: input.todayIso,
  });
  const lastMonthFromWork = work.activeJobCount > 0 && work.lastMonth.gross > 0;
  const baseLastMonthIncome = lastMonthFromWork ? work.lastMonth.gross : safeIncome;

  return {
    currentMonthKey,
    lastMonthKey,
    lastMonthIncome: round2(baseLastMonthIncome + lastMonthOtherIncome),
    lastMonthIncomeSource: lastMonthFromWork
      ? "work"
      : lastMonthOtherIncome > 0 && safeIncome === 0
        ? "other"
        : "manual",
    thisMonthEstimatedIncome: round2(work.thisMonth.net + thisMonthOtherIncome),
    thisMonthGrossIncome: work.thisMonth.gross,
    thisMonthDeductionsAndTaxes: work.thisMonth.totalDeductions,
    thisMonthHours: work.thisMonth.hours,
    thisMonthShiftCount: work.thisMonth.shiftCount,
    activeJobCount: work.activeJobCount,
    workTrackerAvailable: work.activeJobCount > 0,
    thisMonthOtherIncome,
    lastMonthOtherIncome,
    thisMonthExpenses,
    lastMonthExpenses,
    expensesDelta: round2(thisMonthExpenses - lastMonthExpenses),
  };
}
