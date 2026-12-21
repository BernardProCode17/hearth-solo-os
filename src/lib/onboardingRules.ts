import { parseCurrencyInput } from "@/lib/quickCreateRules";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  buildHomeProfilePatch,
  formatTimeForInput,
  validateQuietHoursDraft,
} from "@/lib/settingsRules";
import type { EnergyLevel, IsoTime, WeekStart } from "@/types/contracts";

/**
 * Pure Onboarding (#1) rules for the optional Vehicles/Transport, Routine +
 * Budget/Quiet Hours steps. Transport maps to `profiles.has_transport` /
 * `profiles.transport_types` (migration 014); every other value maps to an
 * existing `home_profile` column.
 */

export const ONBOARDING_TOTAL_STEPS = 6;

// ------------------------------------------------------------------
// Vehicles & transport question (v1.3.1) — profiles.has_transport / transport_types
// ------------------------------------------------------------------

export type TransportType = "car" | "bike" | "scooter" | "transit" | "other";

export const TRANSPORT_TYPE_OPTIONS: { value: TransportType; label: string }[] = [
  { value: "car", label: "Car" },
  { value: "bike", label: "Bike" },
  { value: "scooter", label: "Scooter" },
  { value: "transit", label: "Transit pass" },
  { value: "other", label: "Other" },
];

export function isTransportType(value: unknown): value is TransportType {
  return (
    typeof value === "string" && TRANSPORT_TYPE_OPTIONS.some((option) => option.value === value)
  );
}

/** Keep only known transport types, de-duplicated in option order. */
export function normalizeTransportTypes(values: string[] | null | undefined): TransportType[] {
  const input = values ?? [];
  return TRANSPORT_TYPE_OPTIONS.map((option) => option.value).filter((type) =>
    input.includes(type),
  );
}

export function getTransportTypeLabel(type: string | null | undefined): string {
  const match = TRANSPORT_TYPE_OPTIONS.find((option) => option.value === type);
  return match?.label ?? "Other";
}

export interface OnboardingTransportDraft {
  hasTransport: boolean;
  /** Selected transport types (multi-select chips); ignored while hasTransport is false. */
  transportTypes: TransportType[];
}

export interface OnboardingTransportPayload {
  has_transport: boolean;
  transport_types: TransportType[];
}

export type OnboardingTransportResult =
  | { ok: true; payload: OnboardingTransportPayload }
  | { ok: false; error: string };

export function getDefaultOnboardingTransportDraft(): OnboardingTransportDraft {
  return { hasTransport: false, transportTypes: [] };
}

/** Prefill the transport question from an existing `profiles` row (replay). */
export function buildOnboardingTransportDraft(
  profile: { has_transport?: boolean | null; transport_types?: string[] | null } | null | undefined,
): OnboardingTransportDraft {
  if (!profile) return getDefaultOnboardingTransportDraft();
  const transportTypes = normalizeTransportTypes(profile.transport_types);
  return {
    hasTransport: Boolean(profile.has_transport),
    transportTypes,
  };
}

/** Toggle a transport type on/off (multi-select chips). */
export function toggleTransportType(selected: TransportType[], type: TransportType): TransportType[] {
  const next = selected.includes(type)
    ? selected.filter((value) => value !== type)
    : [...selected, type];
  return normalizeTransportTypes(next);
}

/**
 * Normalize the transport answer. `has_transport` gates the Vehicles row in
 * More; transport types are optional detail (emptied when transport is off).
 */
export function validateOnboardingTransportDraft(
  draft: OnboardingTransportDraft,
): OnboardingTransportResult {
  if (!draft.hasTransport) {
    return { ok: true, payload: { has_transport: false, transport_types: [] } };
  }
  return {
    ok: true,
    payload: { has_transport: true, transport_types: normalizeTransportTypes(draft.transportTypes) },
  };
}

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

/** Route param used by Settings/Profile to replay the wizard (`?replay=1`). */
export const ONBOARDING_REPLAY_PARAM = "replay";

/** True when `/onboarding` was opened in replay mode (`?replay=1` or `true`). */
export function isOnboardingReplayParam(value: string | null | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/** Existing `home_profile` fields needed to prefill the replay wizard. */
export interface OnboardingProfilePrefill {
  default_energy: EnergyLevel;
  week_starts_on: WeekStart;
  monthly_income: number;
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
}

/**
 * Prefill the Routine / Budget / Quiet Hours draft from an existing
 * `home_profile` (replay mode). Missing profile or fields fall back to the
 * same defaults as a fresh onboarding run.
 */
export function buildOnboardingPreferencesDraft(
  profile: OnboardingProfilePrefill | null | undefined,
): OnboardingPreferencesDraft {
  const defaults = getDefaultOnboardingPreferences();
  if (!profile) return defaults;

  const quietStart = formatTimeForInput(profile.quiet_hours_start);
  const quietEnd = formatTimeForInput(profile.quiet_hours_end);
  const monthlyIncome =
    Number.isFinite(profile.monthly_income) && profile.monthly_income > 0
      ? String(profile.monthly_income)
      : "";

  return {
    defaultEnergy: profile.default_energy,
    weekStartsOn: profile.week_starts_on,
    monthlyIncome,
    quietHoursEnabled: quietStart.length > 0 && quietEnd.length > 0,
    quietHoursStart: quietStart.length > 0 ? quietStart : defaults.quietHoursStart,
    quietHoursEnd: quietEnd.length > 0 ? quietEnd : defaults.quietHoursEnd,
  };
}
