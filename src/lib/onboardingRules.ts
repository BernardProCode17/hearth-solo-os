import { DEFAULT_DIGEST_HOUR, parseTimeToMinutes } from "@/lib/digestRules";
import { parseCurrencyInput } from "@/lib/quickCreateRules";
import {
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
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
  HomeProfileRow,
  HomeType,
  IsoTime,
  LaundrySetup,
  ProfileRow,
} from "@/types/contracts";

/**
 * Pure Onboarding (#1) rules — v1.6.0 five-step wizard:
 * 1) You (preferred name, province + city, home type)
 * 2) Home, pets & transport (laundry, pets, transport)
 * 3) Money basics (monthly take-home income, current funds, ONE recurring bill)
 * 4) Rhythm & reminders (morning reminder ON by default + quiet hours)
 * 5) Almost done (finish screen with optional deep-links to Work and Lease)
 *
 * Everything maps to existing columns / tables plus `profiles.preferred_name`
 * (migration 017_profile_preferred_name.sql). Zero runtime dependencies (the
 * rule helpers are pure) so the logic can be executed directly with Node.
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

// ------------------------------------------------------------------
// Replay param
// ------------------------------------------------------------------

/** Route param used by Settings/Profile to replay the wizard (`?replay=1`). */
export const ONBOARDING_REPLAY_PARAM = "replay";

/** True when `/onboarding` was opened in replay mode (`?replay=1` or `true`). */
export function isOnboardingReplayParam(value: string | null | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

// ------------------------------------------------------------------
// Step 1 — You (preferred name, province + city, home type)
// ------------------------------------------------------------------

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const PREFERRED_NAME_MAX_LENGTH = 60;

export interface OnboardingYouHomeDraft {
  preferredName: string;
  homeType: HomeType;
  laundrySetup: LaundrySetup;
}

export type OnboardingYouHomeResult =
  | { ok: true; preferredName: string | null }
  | { ok: false; error: string };

/**
 * Validate the greeting name (optional). Blank → null (greeting falls back to
 * the first word of `profiles.full_name`). Never writes `full_name` itself.
 */
export function validateOnboardingYouHomeDraft(
  draft: OnboardingYouHomeDraft,
): OnboardingYouHomeResult {
  const preferredName = draft.preferredName.trim().replace(/\s+/g, " ");
  if (preferredName.length > PREFERRED_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Keep your preferred name under ${PREFERRED_NAME_MAX_LENGTH} characters.`,
    };
  }
  return { ok: true, preferredName: preferredName.length > 0 ? preferredName : null };
}

export function buildOnboardingYouHomeDraft(
  homeProfile: Pick<HomeProfileRow, "home_type" | "laundry_setup"> | null | undefined,
  accountProfile: Pick<ProfileRow, "full_name" | "preferred_name"> | null | undefined,
): OnboardingYouHomeDraft {
  const preferred = (accountProfile?.preferred_name ?? "").trim();
  const fullName = (accountProfile?.full_name ?? "").trim();
  const firstName = fullName.split(/\s+/)[0] ?? "";
  return {
    preferredName: preferred.length > 0 ? preferred : firstName,
    homeType: homeProfile?.home_type ?? "apartment",
    laundrySetup: homeProfile?.laundry_setup ?? "none",
  };
}

// Step 1 — Location & auto-tax ---------------------------------------

export interface OnboardingLocationDraft {
  city: string;
  regionCode: string;
}

export interface OnboardingLocationPayload {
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
      city_label: trimmedOrNull(draft.city),
      region_code: regionCode,
      country_code: DEFAULT_COUNTRY_CODE,
    },
  };
}

export function buildOnboardingLocationDraft(
  accountProfile: Pick<ProfileRow, "city_label" | "region_code"> | null | undefined,
): OnboardingLocationDraft {
  return {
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
// ------------------------------------------------------------------
// Step 3 — Money basics (income, current funds, one recurring bill)
// ------------------------------------------------------------------

export interface OnboardingMoneyDraft {
  /** Raw monthly take-home income input (CAD); blank means 0 / skip. */
  monthlyIncome: string;
  /** Raw Current Funds starting balance input (CAD); blank means 0 / skip. */
  currentFunds: string;
  billName: string;
  billAmount: string;
  billDueDay: string;
}

export interface OnboardingBillPayload {
  name: string;
  amount: number;
  /** 1–31, or null when the user left the due day blank. */
  due_day: number | null;
}

export interface OnboardingMoneyPayload {
  monthlyIncome: number;
  currentFunds: number;
  bill: OnboardingBillPayload | null;
}

export type OnboardingMoneyResult =
  | { ok: true; payload: OnboardingMoneyPayload }
  | { ok: false; error: string };

function parseOptionalAmount(
  raw: string,
  fallbackError: string,
  negativeError: string,
): { value: number; error: null } | { value: null; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { value: 0, error: null };
  const parsed = parseCurrencyInput(trimmed);
  if (parsed.error !== null || parsed.value === null) {
    return { value: null, error: parsed.error ?? fallbackError };
  }
  if (parsed.value < 0) return { value: null, error: negativeError };
  return { value: Math.round(parsed.value * 100) / 100, error: null };
}

/**
 * Validate the money step. Income, funds and the bill are all optional; the
 * bill is only created when at least one of its fields is filled, and then
 * name + amount are required (due day optional, 1–31).
 */
export function validateOnboardingMoneyDraft(draft: OnboardingMoneyDraft): OnboardingMoneyResult {
  const income = parseOptionalAmount(
    draft.monthlyIncome,
    "Enter your monthly income like 3200.",
    "Monthly income must be 0 or more.",
  );
  if (income.error !== null) return { ok: false, error: income.error };

  const funds = parseOptionalAmount(
    draft.currentFunds,
    "Enter your starting balance like 1200.",
    "Starting balance must be 0 or more.",
  );
  if (funds.error !== null) return { ok: false, error: funds.error };

  const billName = draft.billName.trim().replace(/\s+/g, " ");
  const billAmountRaw = draft.billAmount.trim();
  const billDueDayRaw = draft.billDueDay.trim();
  const hasAnyBillField =
    billName.length > 0 || billAmountRaw.length > 0 || billDueDayRaw.length > 0;

  let bill: OnboardingBillPayload | null = null;
  if (hasAnyBillField) {
    if (billName.length === 0) {
      return { ok: false, error: "Add a name for your bill, or clear the bill fields to skip." };
    }
    if (billAmountRaw.length === 0) {
      return {
        ok: false,
        error: "Enter the bill amount like 1200, or clear the bill fields to skip.",
      };
    }
    const amount = parseOptionalAmount(
      billAmountRaw,
      "Enter the bill amount like 1200.",
      "Bill amount must be 0 or more.",
    );
    if (amount.error !== null) return { ok: false, error: amount.error };

    let dueDay: number | null = null;
    if (billDueDayRaw.length > 0) {
      if (!/^\d{1,2}$/.test(billDueDayRaw)) {
        return { ok: false, error: "Bill due day must be between 1 and 31." };
      }
      const day = Number(billDueDayRaw);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        return { ok: false, error: "Bill due day must be between 1 and 31." };
      }
      dueDay = day;
    }
    bill = { name: billName, amount: amount.value, due_day: dueDay };
  }

  return {
    ok: true,
    payload: { monthlyIncome: income.value, currentFunds: funds.value, bill },
  };
}

/** Prefill the money step from an existing profile + home_profile (replay). */
export function buildOnboardingMoneyDraft(
  accountProfile: Pick<ProfileRow, "current_funds"> | null | undefined,
  homeProfile: Pick<HomeProfileRow, "monthly_income"> | null | undefined,
): OnboardingMoneyDraft {
  const funds = accountProfile?.current_funds ?? 0;
  const income = homeProfile?.monthly_income ?? 0;
  return {
    monthlyIncome: Number.isFinite(income) && income > 0 ? String(income) : "",
    currentFunds: Number.isFinite(funds) && funds > 0 ? String(funds) : "",
    billName: "",
    billAmount: "",
    billDueDay: "",
  };
}
// ------------------------------------------------------------------
// Step 4 — Rhythm & reminders (morning reminder ON by default + quiet hours)
// ------------------------------------------------------------------

export interface OnboardingRhythmDraft {
  /** Morning reminder toggle — ON by default on a fresh run (asks permission at finish). */
  reminderEnabled: boolean;
  /** Morning reminder time (HH:MM) → saved as the device-local digest hour. */
  reminderTime: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface OnboardingRhythmPayload {
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
  reminderHour: number;
  reminderEnabled: boolean;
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
      reminderEnabled: draft.reminderEnabled,
    },
  };
}

/**
 * "Skip for now — use defaults" on the rhythm step: quiet hours off, reminder
 * off (no permission prompt), hour kept from the picker when valid else 9.
 */
export function buildSkippedOnboardingRhythmPayload(
  reminderTime?: string | null,
): OnboardingRhythmPayload {
  const minutes = parseTimeToMinutes(reminderTime ?? "");
  return {
    quiet_hours_start: null,
    quiet_hours_end: null,
    reminderHour:
      minutes === null
        ? DEFAULT_DIGEST_HOUR
        : Math.min(23, Math.max(0, Math.floor(minutes / 60))),
    reminderEnabled: false,
  };
}

export function buildOnboardingRhythmDraft(
  homeProfile: Pick<HomeProfileRow, "quiet_hours_start" | "quiet_hours_end"> | null | undefined,
  digestHour: number | null | undefined = DEFAULT_DIGEST_HOUR,
  reminderEnabledDefault: boolean = true,
): OnboardingRhythmDraft {
  const quietStart = formatTimeForInput(homeProfile?.quiet_hours_start ?? null);
  const quietEnd = formatTimeForInput(homeProfile?.quiet_hours_end ?? null);
  const hour =
    typeof digestHour === "number" && Number.isFinite(digestHour)
      ? Math.min(23, Math.max(0, Math.round(digestHour)))
      : DEFAULT_DIGEST_HOUR;
  return {
    reminderEnabled: reminderEnabledDefault,
    reminderTime: `${String(hour).padStart(2, "0")}:00`,
    quietHoursEnabled: quietStart.length > 0 && quietEnd.length > 0,
    quietHoursStart: quietStart.length > 0 ? quietStart : DEFAULT_QUIET_HOURS_START,
    quietHoursEnd: quietEnd.length > 0 ? quietEnd : DEFAULT_QUIET_HOURS_END,
  };
}

// ------------------------------------------------------------------
// Persistence shapes
// ------------------------------------------------------------------

/**
 * Existing `profiles` columns written by the onboarding wizard. v1.6.0 writes
 * `preferred_name` (migration 017) instead of `full_name`, so the greeting
 * never clobbers the full name used on emails and PDF exports.
 */
export interface OnboardingProfilePatch {
  preferred_name?: string | null;
  city_label?: string | null;
  region_code?: string;
  country_code?: string;
  current_funds?: number;
}

/**
 * `home_profile` fields written by the wizard's money + rhythm steps. Default
 * energy and week start are not asked in onboarding (seeded defaults stay).
 */
export interface OnboardingPreferencesPayload {
  monthly_income: number;
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
}



