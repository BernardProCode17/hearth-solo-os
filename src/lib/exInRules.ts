import {
  calculateBudgetSummary,
  getMonthKeyFromIso,
  shiftMonthKey,
  type ExpenseLike,
} from "@/lib/budgetRules";
import { getEffectiveTaxInfo, type TaxSettings } from "@/lib/taxPresets";
import type { IsoDate } from "@/types/contracts";

/**
 * Pure ExIn (Income & Expense) rules for the Budget tab: last month's income,
 * this month's estimated income (work hours arrive with the v1.2 Work
 * Tracker — gracefully $0 until then), and actual expenses vs last month.
 * Zero runtime dependencies beyond the other pure rule modules.
 */

export interface ExInSummary {
  currentMonthKey: string;
  lastMonthKey: string;
  /** Monthly income setting (`home_profile.monthly_income`) treated as last month's income. */
  lastMonthIncome: number;
  /** Always 0 until the v1.2 Work Tracker logs work hours. */
  thisMonthEstimatedIncome: number;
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
}): ExInSummary {
  const currentMonthKey = getMonthKeyFromIso(input.todayIso);
  const lastMonthKey = shiftMonthKey(currentMonthKey, -1);

  const thisMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, currentMonthKey);
  const lastMonth = calculateBudgetSummary(input.monthlyIncome, input.expenses, lastMonthKey);

  const thisMonthExpenses = Math.round(thisMonth.spent * 100) / 100;
  const lastMonthExpenses = Math.round(lastMonth.spent * 100) / 100;
  const safeIncome = Number.isFinite(input.monthlyIncome) ? Math.max(0, input.monthlyIncome) : 0;

  return {
    currentMonthKey,
    lastMonthKey,
    lastMonthIncome: Math.round(safeIncome * 100) / 100,
    thisMonthEstimatedIncome: 0,
    workTrackerAvailable: false,
    thisMonthExpenses,
    lastMonthExpenses,
    expensesDelta: Math.round((thisMonthExpenses - lastMonthExpenses) * 100) / 100,
    taxPresetLabel: getEffectiveTaxInfo(input.taxSettings).label,
  };
}
