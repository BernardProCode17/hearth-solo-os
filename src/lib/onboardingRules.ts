import { parseCurrencyInput } from "@/lib/quickCreateRules";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  buildHomeProfilePatch,
  validateQuietHoursDraft,
} from "@/lib/settingsRules";
import type { EnergyLevel, IsoTime, WeekStart } from "@/types/contracts";

/**
 * Pure Onboarding (#1) rules for the optional Routine + Budget/Quiet Hours
 * steps. Every value maps to an existing `home_profile` column — no migration.
 */

export const ONBOARDING_TOTAL_STEPS = 5;

export interface OnboardingPreferencesDraft {
  defaultEnergy: EnergyLevel;
  weekStartsOn: WeekStart;
  /** Raw monthly income input (CAD); blank means "skip". */
  monthlyIncome: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface OnboardingPreferencesPayload {
  default_energy: EnergyLevel;
  week_starts_on: WeekStart;
  monthly_income: number;
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
}

export type OnboardingPreferencesResult =
  | { ok: true; payload: OnboardingPreferencesPayload }
  | { ok: false; error: string };

/** Sensible defaults for the new steps (all skippable / changeable in Settings). */
export function getDefaultOnboardingPreferences(): OnboardingPreferencesDraft {
  return {
    defaultEnergy: "medium",
    weekStartsOn: "sunday",
    monthlyIncome: "",
    quietHoursEnabled: false,
    quietHoursStart: DEFAULT_QUIET_HOURS_START,
    quietHoursEnd: DEFAULT_QUIET_HOURS_END,
  };
}

/**
 * Validate the Routine + Budget/Quiet Hours answers. Blank income (`0`) and
 * disabled quiet hours (nulls) are valid — those questions are optional.
 */
export function validateOnboardingPreferences(
  draft: OnboardingPreferencesDraft,
): OnboardingPreferencesResult {
  const routine = buildHomeProfilePatch({
    default_energy: draft.defaultEnergy,
    week_starts_on: draft.weekStartsOn,
  });
  if (!routine.ok) return { ok: false, error: routine.error };

  let monthlyIncome = 0;
  if (draft.monthlyIncome.trim().length > 0) {
    const parsed = parseCurrencyInput(draft.monthlyIncome);
    if (parsed.error !== null || parsed.value === null) {
      return { ok: false, error: parsed.error ?? "Enter your monthly income like 3200." };
    }
    if (parsed.value < 0) {
      return { ok: false, error: "Monthly income must be 0 or more." };
    }
    monthlyIncome = Math.round(parsed.value * 100) / 100;
  }

  const quiet = validateQuietHoursDraft({
    enabled: draft.quietHoursEnabled,
    start: draft.quietHoursStart,
    end: draft.quietHoursEnd,
  });
  if (!quiet.ok) return { ok: false, error: quiet.error };

  return {
    ok: true,
    payload: {
      default_energy: routine.payload.default_energy ?? draft.defaultEnergy,
      week_starts_on: routine.payload.week_starts_on ?? draft.weekStartsOn,
      monthly_income: monthlyIncome,
      quiet_hours_start: quiet.payload.quiet_hours_start,
      quiet_hours_end: quiet.payload.quiet_hours_end,
    },
  };
}

/** Routine defaults with the optional Budget/Quiet Hours questions skipped. */
export function buildSkippedOnboardingPreferences(
  defaultEnergy: EnergyLevel = "medium",
  weekStartsOn: WeekStart = "sunday",
): OnboardingPreferencesPayload {
  return {
    default_energy: defaultEnergy,
    week_starts_on: weekStartsOn,
    monthly_income: 0,
    quiet_hours_start: null,
    quiet_hours_end: null,
  };
}
