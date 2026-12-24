import type {
  EnergyLevel,
  HomeProfileFields,
  HomeType,
  LaundrySetup,
  WeekStart,
} from "@/types/contracts";
import { isThemeId, type ThemeId } from "@/theme/themes";

/**
 * Pure rules for Settings (#12): Home Setup & Preferences options, quiet-hours
 * normalization/validation, and validated `home_profile` patch building.
 * Zero runtime dependencies so it can be executed with Node.
 */

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export const HOME_TYPE_VALUES: HomeType[] = ["apartment", "condo", "house", "townhouse", "other"];
export const HOME_TYPE_OPTIONS: SelectOption<HomeType>[] = [
  { value: "apartment", label: "Apartment" },
  { value: "condo", label: "Condo" },
  { value: "house", label: "House" },
  { value: "townhouse", label: "Townhouse" },
  { value: "other", label: "Other" },
];

export const LAUNDRY_SETUP_VALUES: LaundrySetup[] = [
  "in_unit",
  "in_building",
  "shared_laundromat",
  "none",
];
export const LAUNDRY_SETUP_OPTIONS: SelectOption<LaundrySetup>[] = [
  { value: "in_unit", label: "In my unit" },
  { value: "in_building", label: "In my building" },
  { value: "shared_laundromat", label: "Shared laundromat" },
  { value: "none", label: "No laundry here" },
];

export const DEFAULT_ENERGY_VALUES: EnergyLevel[] = ["low", "medium", "high"];
export const DEFAULT_ENERGY_OPTIONS: SelectOption<EnergyLevel>[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const WEEK_START_VALUES: WeekStart[] = ["sunday", "monday"];
export const WEEK_START_OPTIONS: SelectOption<WeekStart>[] = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
];

export const CURRENCY_LABEL = "CAD — Canadian dollar";
export const DEFAULT_QUIET_HOURS_START = "22:00";
export const DEFAULT_QUIET_HOURS_END = "07:00";

export type HomePreferencesPatch = Partial<
  Pick<
    HomeProfileFields,
    | "home_type"
    | "laundry_setup"
    | "has_pets"
    | "quiet_hours_start"
    | "quiet_hours_end"
    | "default_energy"
    | "week_starts_on"
    | "theme"
  >
>;

export type PreferencesValidationResult =
  | { ok: true; payload: HomePreferencesPatch }
  | { ok: false; error: string };

export type QuietHoursValidationResult =
  | { ok: true; payload: { quiet_hours_start: string | null; quiet_hours_end: string | null } }
  | { ok: false; error: string };

function parseClockInput(input: string): { value: string | null; error: string | null } {
  const trimmed = input.trim();
  if (trimmed.length === 0) return { value: null, error: null };
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  const hoursPart = match?.[1];
  const minutesPart = match?.[2];
  if (!hoursPart || !minutesPart) {
    return { value: null, error: "Enter a time as HH:MM (24-hour)." };
  }
  return { value: `${hoursPart.padStart(2, "0")}:${minutesPart}`, error: null };
}

/** Format a Postgres `time` value for an HH:MM text input ("" when unset). */
export function formatTimeForInput(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(trimmed);
  const hoursPart = match?.[1];
  const minutesPart = match?.[2];
  if (!hoursPart || !minutesPart) return "";
  return `${hoursPart.padStart(2, "0")}:${minutesPart}`;
}

/** Normalize a Postgres `time` value to `HH:MM` (null when unset/invalid). */
export function normalizeQuietTime(value: string | null | undefined): string | null {
  const formatted = formatTimeForInput(value);
  return formatted.length > 0 ? formatted : null;
}

export function getQuietHoursSummary(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const normalizedStart = normalizeQuietTime(start);
  const normalizedEnd = normalizeQuietTime(end);
  if (!normalizedStart || !normalizedEnd) return "Quiet hours off";
  return `Quiet hours: ${normalizedStart} – ${normalizedEnd}`;
}

/** Validate the quiet-hours editor draft into the persisted `home_profile` fields. */
export function validateQuietHoursDraft(draft: {
  enabled: boolean;
  start: string;
  end: string;
}): QuietHoursValidationResult {
  if (!draft.enabled) {
    return { ok: true, payload: { quiet_hours_start: null, quiet_hours_end: null } };
  }

  const start = parseClockInput(draft.start);
  if (start.error || !start.value) {
    return {
      ok: false,
      error: start.error ?? "Enter a start time as HH:MM (24-hour).",
    };
  }
  const end = parseClockInput(draft.end);
  if (end.error || !end.value) {
    return { ok: false, error: end.error ?? "Enter an end time as HH:MM (24-hour)." };
  }
  if (start.value === end.value) {
    return { ok: false, error: "Quiet hours start and end must be different times." };
  }

  return { ok: true, payload: { quiet_hours_start: start.value, quiet_hours_end: end.value } };
}

function isHomeType(value: unknown): value is HomeType {
  return typeof value === "string" && (HOME_TYPE_VALUES as string[]).includes(value);
}

function isLaundrySetup(value: unknown): value is LaundrySetup {
  return typeof value === "string" && (LAUNDRY_SETUP_VALUES as string[]).includes(value);
}

function isEnergyLevel(value: unknown): value is EnergyLevel {
  return typeof value === "string" && (DEFAULT_ENERGY_VALUES as string[]).includes(value);
}

function isWeekStart(value: unknown): value is WeekStart {
  return typeof value === "string" && (WEEK_START_VALUES as string[]).includes(value);
}

function validateOptionalTime(
  value: unknown,
  label: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: `${label} must be a HH:MM time or empty.` };
  const parsed = parseClockInput(value);
  if (parsed.error) return { ok: false, error: `${label}: ${parsed.error}` };
  return { ok: true, value: parsed.value };
}

/** Validate a partial `home_profile` preference patch before persisting it. */
export function buildHomeProfilePatch(patch: HomePreferencesPatch): PreferencesValidationResult {
  const payload: HomePreferencesPatch = {};

  if (patch.home_type !== undefined) {
    if (!isHomeType(patch.home_type)) return { ok: false, error: "Choose a valid home type." };
    payload.home_type = patch.home_type;
  }
  if (patch.laundry_setup !== undefined) {
    if (!isLaundrySetup(patch.laundry_setup)) {
      return { ok: false, error: "Choose a valid laundry setup." };
    }
    payload.laundry_setup = patch.laundry_setup;
  }
  if (patch.has_pets !== undefined) {
    if (typeof patch.has_pets !== "boolean") {
      return { ok: false, error: "Pet setting must be true or false." };
    }
    payload.has_pets = patch.has_pets;
  }
  if (patch.default_energy !== undefined) {
    if (!isEnergyLevel(patch.default_energy)) {
      return { ok: false, error: "Choose a valid default energy level." };
    }
    payload.default_energy = patch.default_energy;
  }
  if (patch.week_starts_on !== undefined) {
    if (!isWeekStart(patch.week_starts_on)) {
      return { ok: false, error: "Choose Sunday or Monday as the week start." };
    }
    payload.week_starts_on = patch.week_starts_on;
  }
  if (patch.quiet_hours_start !== undefined) {
    const start = validateOptionalTime(patch.quiet_hours_start, "Quiet hours start");
    if (!start.ok) return { ok: false, error: start.error };
    payload.quiet_hours_start = start.value;
  }
  if (patch.quiet_hours_end !== undefined) {
    const end = validateOptionalTime(patch.quiet_hours_end, "Quiet hours end");
    if (!end.ok) return { ok: false, error: end.error };
    payload.quiet_hours_end = end.value;
  }
  if (patch.theme !== undefined) {
    if (!isThemeId(patch.theme)) {
      return { ok: false, error: "Choose a valid light theme." };
    }
    payload.theme = patch.theme as ThemeId;
  }

  if (Object.keys(payload).length === 0) {
    return { ok: false, error: "Choose at least one setting to update." };
  }
  return { ok: true, payload };
}

export function getHomeTypeLabel(value: HomeType): string {
  return HOME_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function getLaundrySetupLabel(value: LaundrySetup): string {
  return LAUNDRY_SETUP_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
