import {
  calculateBudgetSummary,
  getMonthKeyFromIso,
  shiftMonthKey,
  type ExpenseLike,
} from "@/lib/budgetRules";
import { getEffectiveTaxInfo, type TaxSettings } from "@/lib/taxPresets";
import { buildWorkSummary, type JobLike, type ShiftLike } from "@/lib/workRules";
import type { IsoDate } from "@/types/contracts";

/**
 * Pure ExIn (Income & Expense) rules for the Budget tab: last month's income
 * (Work gross when last month has work data, else the saved monthly income
 * setting), this month's estimated net take-home from the v1.2 Work Tracker
 * (all active jobs' logged shifts + deductions/taxes), and actual expenses vs
 * last month. Zero runtime dependencies beyond the other pure rule modules.
 */

export type ExInIncomeSource = "work" | "manual";

export interface ExInSummary {
  currentMonthKey: string;
  lastMonthKey: string;
  /** Last month's total income (Work gross when available, else the saved setting). */
  lastMonthIncome: number;
  /** Where `lastMonthIncome` came from. */
  lastMonthIncomeSource: ExInIncomeSource;
  /** Estimated net take-home this month across all active jobs. */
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
  /** Actual expenses posted this month (purchases bought + paid bills + manual expenses). */
  thisMonthExpenses: number;
  /** Actual expenses for last month (comparison preview). */
  lastMonthExpenses: number;
  /** thisMonthExpenses − lastMonthExpenses (positive = spending more). */
  expensesDelta: number;
  /** Active tax preset label, e.g. "BC — GST 5% + PST 7% (12%)". */
  taxPresetLabel: string;
}

export function buildExInSummary(input: {
  monthlyIncome: number;
  expenses: ExpenseLike[];
  todayIso: IsoDate;
  taxSettings: TaxSettings;
  jobs?: JobLike[];
  shifts?: ShiftLike[];
}): ExInSummary {
  const currentMonthKey = getMonthKeyFromIso(input.todayIso);
  const lastMonthKey = shiftMonthKey(currentMonthKey, -1);

  const thisMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, currentMonthKey);
  const lastMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, lastMonthKey);

  const thisMonthExpenses = Math.round(thisMonth.spent * 100) / 100;
  const lastMonthExpenses = Math.round(lastMonth.spent * 100) / 100;
  const safeIncome = Number.isFinite(input.monthlyIncome) ? Math.max(0, input.monthlyIncome) : 0;

  const work = buildWorkSummary({
    jobs: input.jobs ?? [],
    shifts: input.shifts ?? [],
    todayIso: input.todayIso,
  });
  const lastMonthFromWork = work.activeJobCount > 0 && work.lastMonth.gross > 0;

  return {
    currentMonthKey,
    lastMonthKey,
    lastMonthIncome: lastMonthFromWork
      ? Math.round(work.lastMonth.gross * 100) / 100
      : Math.round(safeIncome * 100) / 100,
    lastMonthIncomeSource: lastMonthFromWork ? "work" : "manual",
    thisMonthEstimatedIncome: work.thisMonth.net,
    thisMonthGrossIncome: work.thisMonth.gross,
    thisMonthDeductionsAndTaxes: work.thisMonth.totalDeductions,
    thisMonthHours: work.thisMonth.hours,
    thisMonthShiftCount: work.thisMonth.shiftCount,
    activeJobCount: work.activeJobCount,
    workTrackerAvailable: work.activeJobCount > 0,
    thisMonthExpenses,
    lastMonthExpenses,
    expensesDelta: Math.round((thisMonthExpenses - lastMonthExpenses) * 100) / 100,
    taxPresetLabel: getEffectiveTaxInfo(input.taxSettings).label,
  };
}
