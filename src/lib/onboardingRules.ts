import { DEFAULT_DIGEST_HOUR, parseTimeToMinutes } from "@/lib/digestRules";
import { parseCurrencyInput } from "@/lib/quickCreateRules";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  buildHomeProfilePatch,
  formatTimeForInput,
  validateQuietHoursDraft,
} from "@/lib/settingsRules";
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_REGION_CODE,
  formatTaxRatePercent,
  getRegionPreset,
  getTaxRateComponentsLabel,
  isKnownRegion,
} from "@/lib/taxPresets";
import type {
  EnergyLevel,
  HomeProfileRow,
  HomeType,
  IsoTime,
  LaundrySetup,
  ProfileRow,
  WeekStart,
} from "@/types/contracts";

/**
 * Pure Onboarding (#1) rules — v1.5 UI 3 five-step wizard: You & Home,
 * Location & Auto-Tax, Funds & Work, Pets & Transport, Daily Rhythm. Transport
 * maps to `profiles.has_transport` / `profiles.transport_types` (migration
 * 014); location/first name/starting funds map to existing `profiles` columns;
 * everything else maps to existing `home_profile` columns. Zero runtime side
 * effects so the logic can be executed directly with Node.
 */

export const ONBOARDING_TOTAL_STEPS = 5;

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

// ------------------------------------------------------------------
// v1.5 UI 3 — five-step wizard drafts & validators
// ------------------------------------------------------------------

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const FIRST_NAME_MAX_LENGTH = 60;

// Step 1 — You & Home ------------------------------------------------

export interface OnboardingYouHomeDraft {
  firstName: string;
  homeType: HomeType;
  laundrySetup: LaundrySetup;
}

export type OnboardingYouHomeResult =
  | { ok: true; firstName: string }
  | { ok: false; error: string };

export function validateOnboardingYouHomeDraft(
  draft: OnboardingYouHomeDraft,
): OnboardingYouHomeResult {
  const firstName = draft.firstName.trim().replace(/\s+/g, " ");
  if (firstName.length > FIRST_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Keep your first name under ${FIRST_NAME_MAX_LENGTH} characters.`,
    };
  }
  return { ok: true, firstName };
}

export function buildOnboardingYouHomeDraft(
  homeProfile: Pick<HomeProfileRow, "home_type" | "laundry_setup"> | null | undefined,
  accountProfile: Pick<ProfileRow, "full_name"> | null | undefined,
): OnboardingYouHomeDraft {
  const fullName = (accountProfile?.full_name ?? "").trim();
  const firstName = fullName.split(/\s+/)[0] ?? "";
  return {
    firstName,
    homeType: homeProfile?.home_type ?? "apartment",
    laundrySetup: homeProfile?.laundry_setup ?? "none",
  };
}

// Step 2 — Location & Auto-Tax ---------------------------------------

export interface OnboardingLocationDraft {
  street: string;
  unit: string;
  city: string;
  regionCode: string;
}

export interface OnboardingLocationPayload {
  address: string | null;
  address_unit: string | null;
  city_label: string | null;
  region_code: string;
  country_code: string;
}

export type OnboardingLocationResult =
  | { ok: true; payload: OnboardingLocationPayload }
  | { ok: false; error: string };

export function validateOnboardingLocationDraft(
  draft: OnboardingLocationDraft,
): OnboardingLocationResult {
  const regionCode = draft.regionCode.trim().toUpperCase() || DEFAULT_REGION_CODE;
  if (!isKnownRegion(DEFAULT_COUNTRY_CODE, regionCode)) {
    return { ok: false, error: "Choose your province or territory." };
  }
  return {
    ok: true,
    payload: {
      address: trimmedOrNull(draft.street),
      address_unit: trimmedOrNull(draft.unit),
      city_label: trimmedOrNull(draft.city),
      region_code: regionCode,
      country_code: DEFAULT_COUNTRY_CODE,
    },
  };
}

export function buildOnboardingLocationDraft(
  accountProfile:
    | Pick<ProfileRow, "address" | "address_unit" | "city_label" | "region_code">
    | null
    | undefined,
): OnboardingLocationDraft {
  return {
    street: accountProfile?.address ?? "",
    unit: accountProfile?.address_unit ?? "",
    city: accountProfile?.city_label ?? "",
    regionCode: accountProfile?.region_code || DEFAULT_REGION_CODE,
  };
}

/** "British Columbia (BC) — GST 5% + PST 7% = 12%" label for the auto-tax preview. */
export function getOnboardingTaxPresetLabel(regionCode: string | null | undefined): string {
  const preset = getRegionPreset(DEFAULT_COUNTRY_CODE, regionCode);
  if (!preset) return "Choose a province or territory.";
  return `${preset.label} (${preset.code}) — ${getTaxRateComponentsLabel(preset)} = ${formatTaxRatePercent(preset.combinedRate)}`;
}

// Step 3 — Funds & Work ----------------------------------------------

export interface OnboardingFundsDraft {
  /** Raw starting balance input (CAD); blank means 0. */
  currentFunds: string;
  /** Optional "I have a primary job" toggle (no DB write; routes to Work on finish). */
  hasPrimaryJob: boolean;
}

export type OnboardingFundsResult =
  | { ok: true; currentFunds: number }
  | { ok: false; error: string };

export function validateOnboardingFundsDraft(
  draft: OnboardingFundsDraft,
): OnboardingFundsResult {
  const raw = draft.currentFunds.trim();
  if (raw.length === 0) return { ok: true, currentFunds: 0 };
  const parsed = parseCurrencyInput(raw);
  if (parsed.error !== null || parsed.value === null) {
    return { ok: false, error: parsed.error ?? "Enter your starting balance like 1200." };
  }
  if (parsed.value < 0) {
    return { ok: false, error: "Starting balance must be 0 or more." };
  }
  return { ok: true, currentFunds: Math.round(parsed.value * 100) / 100 };
}

export function buildOnboardingFundsDraft(
  accountProfile: Pick<ProfileRow, "current_funds"> | null | undefined,
): OnboardingFundsDraft {
  const funds = accountProfile?.current_funds ?? 0;
  return {
    currentFunds: Number.isFinite(funds) && funds > 0 ? String(funds) : "",
    hasPrimaryJob: false,
  };
}

// Step 5 — Daily Rhythm ----------------------------------------------

export const DEFAULT_REMINDER_TIME = "09:00";

export interface OnboardingRhythmDraft {
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  /** Morning reminder time (HH:MM) → saved as the device-local digest hour. */
  reminderTime: string;
}

export interface OnboardingRhythmPayload {
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
  reminderHour: number;
}

export type OnboardingRhythmResult =
  | { ok: true; payload: OnboardingRhythmPayload }
  | { ok: false; error: string };

export function validateOnboardingRhythmDraft(
  draft: OnboardingRhythmDraft,
): OnboardingRhythmResult {
  const quiet = validateQuietHoursDraft({
    enabled: draft.quietHoursEnabled,
    start: draft.quietHoursStart,
    end: draft.quietHoursEnd,
  });
  if (!quiet.ok) return { ok: false, error: quiet.error };

  const minutes = parseTimeToMinutes(draft.reminderTime);
  if (minutes === null) {
    return { ok: false, error: "Enter a morning reminder time like 09:00." };
  }
  return {
    ok: true,
    payload: {
      quiet_hours_start: quiet.payload.quiet_hours_start,
      quiet_hours_end: quiet.payload.quiet_hours_end,
      reminderHour: Math.min(23, Math.max(0, Math.floor(minutes / 60))),
    },
  };
}

export function buildOnboardingRhythmDraft(
  homeProfile: Pick<HomeProfileRow, "quiet_hours_start" | "quiet_hours_end"> | null | undefined,
  digestHour: number | null | undefined = DEFAULT_DIGEST_HOUR,
): OnboardingRhythmDraft {
  const quietStart = formatTimeForInput(homeProfile?.quiet_hours_start ?? null);
  const quietEnd = formatTimeForInput(homeProfile?.quiet_hours_end ?? null);
  const hour =
    typeof digestHour === "number" && Number.isFinite(digestHour)
      ? Math.min(23, Math.max(0, Math.round(digestHour)))
      : DEFAULT_DIGEST_HOUR;
  return {
    quietHoursEnabled: quietStart.length > 0 && quietEnd.length > 0,
    quietHoursStart: quietStart.length > 0 ? quietStart : DEFAULT_QUIET_HOURS_START,
    quietHoursEnd: quietEnd.length > 0 ? quietEnd : DEFAULT_QUIET_HOURS_END,
    reminderTime: `${String(hour).padStart(2, "0")}:00`,
  };
}

/** Existing `profiles` columns written by the onboarding wizard. */
export interface OnboardingProfilePatch {
  full_name?: string | null;
  address?: string | null;
  address_unit?: string | null;
  city_label?: string | null;
  region_code?: string;
  country_code?: string;
  current_funds?: number;
}

