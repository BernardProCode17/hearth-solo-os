/**
 * Data-driven global tax presets for Buying / Purchase List + expense totals
 * (v1.11.0). Canada (13 provinces/territories), the US (50 states + DC),
 * United Kingdom (VAT 20% / 5% / 0%), Australia, New Zealand, and every EU/EEA
 * member state (single national standard rate) ship as data rows — adding a
 * country or rate later only needs new rows in `TAX_COUNTRY_PRESETS`.
 * Rates are fractions (`0.12` = 12%).
 */

import type { TaxMode } from "@/types/contracts";

export interface TaxComponent {
  label: string;
  rate: number;
}

export interface TaxRegionPreset {
  code: string;
  label: string;
  /** Short chip label, e.g. "BC — 12%" or "STD — 20%". */
  summary: string;
  components: TaxComponent[];
  combinedRate: number;
  note?: string;
}

export interface TaxCountryPreset {
  code: string;
  label: string;
  currencyCode: string;
  /** Auto-default tax mode for this country: false = exclusive (CA/US), true = inclusive (UK/AU/NZ/EU). */
  defaultTaxInclusive: boolean;
  /** Region code selected when the country is picked (e.g. "BC", "STD"). */
  defaultRegionCode: string;
  /**
   * True for national-rate countries with more than one row (e.g. the UK VAT
   * tiers): an unmatched stored region falls back to `defaultRegionCode`.
   * Canada / US leave this off so an unknown province/state never guesses a
   * wrong rate (0% + custom override instead).
   */
  fallbackToDefaultRegion?: boolean;
  regions: TaxRegionPreset[];
}

export const DEFAULT_COUNTRY_CODE = "CA";
export const DEFAULT_REGION_CODE = "BC";
export const DEFAULT_CURRENCY_CODE = "CAD";

function roundRate(rate: number): number {
  return Math.round(rate * 1_000_000) / 1_000_000;
}

/** Format a fraction as a compact percent label: 0.12 → "12%", 0.14975 → "14.975%". */
export function formatTaxRatePercent(rate: number): string {
  const percent = Math.round(rate * 100 * 1000) / 1000;
  return `${percent}%`;
}

function makeRegion(
  code: string,
  label: string,
  components: TaxComponent[],
  note?: string,
): TaxRegionPreset {
  const combinedRate = roundRate(components.reduce((sum, component) => sum + component.rate, 0));
  return {
    code,
    label,
    summary: `${code} — ${formatTaxRatePercent(combinedRate)}`,
    components,
    combinedRate,
    ...(note ? { note } : {}),
  };
}

/**
 * Canada — 13 provinces/territories.
 * Notes: GST is 5% federally; BC/MB/SK add PST; ON/NB/NL/NS/PE use HST;
 * QC uses GST 5% + QST 9.975%. Nova Scotia's HST was reduced from 15% to 14%
 * effective 2025-04-01 (this preset uses 14% — update this data row if the
 * rate changes again).
 */
const CANADA_REGIONS: TaxRegionPreset[] = [
  makeRegion("AB", "Alberta", [{ label: "GST", rate: 0.05 }]),
  makeRegion("BC", "British Columbia", [
    { label: "GST", rate: 0.05 },
    { label: "PST", rate: 0.07 },
  ]),
  makeRegion("MB", "Manitoba", [
    { label: "GST", rate: 0.05 },
    { label: "PST", rate: 0.07 },
  ]),
  makeRegion("NB", "New Brunswick", [{ label: "HST", rate: 0.15 }]),
  makeRegion("NL", "Newfoundland and Labrador", [{ label: "HST", rate: 0.15 }]),
  makeRegion("NT", "Northwest Territories", [{ label: "GST", rate: 0.05 }]),
  makeRegion(
    "NS",
    "Nova Scotia",
    [{ label: "HST", rate: 0.14 }],
    "HST reduced from 15% to 14% effective 2025-04-01.",
  ),
  makeRegion("NU", "Nunavut", [{ label: "GST", rate: 0.05 }]),
  makeRegion("ON", "Ontario", [{ label: "HST", rate: 0.13 }]),
  makeRegion("PE", "Prince Edward Island", [{ label: "HST", rate: 0.15 }]),
  makeRegion("QC", "Quebec", [
    { label: "GST", rate: 0.05 },
    { label: "QST", rate: 0.09975 },
  ]),
  makeRegion("SK", "Saskatchewan", [
    { label: "GST", rate: 0.05 },
    { label: "PST", rate: 0.06 },
  ]),
  makeRegion("YT", "Yukon", [{ label: "GST", rate: 0.05 }]),
];

/**
 * United States — all 50 states + DC at statewide base sales-tax rates.
 * County and city taxes vary widely; the Profile custom-rate override covers
 * the combined local rate for the user's address.
 */
const US_STATE_RATES: Array<[string, string, number]> = [
  ["AL", "Alabama", 0.04],
  ["AK", "Alaska", 0],
  ["AZ", "Arizona", 0.056],
  ["AR", "Arkansas", 0.065],
  ["CA", "California", 0.0725],
  ["CO", "Colorado", 0.029],
  ["CT", "Connecticut", 0.0635],
  ["DE", "Delaware", 0],
  ["DC", "District of Columbia", 0.06],
  ["FL", "Florida", 0.06],
  ["GA", "Georgia", 0.04],
  ["HI", "Hawaii", 0.04],
  ["ID", "Idaho", 0.06],
  ["IL", "Illinois", 0.0625],
  ["IN", "Indiana", 0.07],
  ["IA", "Iowa", 0.06],
  ["KS", "Kansas", 0.065],
  ["KY", "Kentucky", 0.06],
  ["LA", "Louisiana", 0.0445],
  ["ME", "Maine", 0.055],
  ["MD", "Maryland", 0.06],
  ["MA", "Massachusetts", 0.0625],
  ["MI", "Michigan", 0.06],
  ["MN", "Minnesota", 0.06875],
  ["MS", "Mississippi", 0.07],
  ["MO", "Missouri", 0.04225],
  ["MT", "Montana", 0],
  ["NE", "Nebraska", 0.055],
  ["NV", "Nevada", 0.0685],
  ["NH", "New Hampshire", 0],
  ["NJ", "New Jersey", 0.06625],
  ["NM", "New Mexico", 0.04875],
  ["NY", "New York", 0.04],
  ["NC", "North Carolina", 0.0475],
  ["ND", "North Dakota", 0.05],
  ["OH", "Ohio", 0.0575],
  ["OK", "Oklahoma", 0.045],
  ["OR", "Oregon", 0],
  ["PA", "Pennsylvania", 0.06],
  ["RI", "Rhode Island", 0.07],
  ["SC", "South Carolina", 0.06],
  ["SD", "South Dakota", 0.042],
  ["TN", "Tennessee", 0.07],
  ["TX", "Texas", 0.0625],
  ["UT", "Utah", 0.061],
  ["VT", "Vermont", 0.06],
  ["VA", "Virginia", 0.053],
  ["WA", "Washington", 0.065],
  ["WV", "West Virginia", 0.06],
  ["WI", "Wisconsin", 0.05],
  ["WY", "Wyoming", 0.04],
];

const US_REGIONS: TaxRegionPreset[] = US_STATE_RATES.map(([code, label, rate]) =>
  makeRegion(code, label, [{ label: "Sales tax", rate }]),
);

/** United Kingdom — standard VAT 20% (default) plus the reduced 5% / zero 0% quick options. */
const UK_REGIONS: TaxRegionPreset[] = [
  makeRegion("STD", "Standard VAT (20%)", [{ label: "VAT", rate: 0.2 }]),
  makeRegion("RED", "Reduced VAT (5%)", [{ label: "VAT", rate: 0.05 }]),
  makeRegion("ZERO", "Zero-rated (0%)", [{ label: "VAT", rate: 0 }]),
];

/** Single-rate country helper: one national rate, region code = country code. */
function makeSingleRegionCountry(
  code: string,
  label: string,
  currencyCode: string,
  taxLabel: string,
  rate: number,
): TaxCountryPreset {
  return {
    code,
    label,
    currencyCode,
    defaultTaxInclusive: true,
    defaultRegionCode: code,
    fallbackToDefaultRegion: true,
    regions: [makeRegion(code, `${label} — ${taxLabel}`, [{ label: taxLabel, rate }])],
  };
}


/** Future countries can be appended here as data rows only. */
export const TAX_COUNTRY_PRESETS: TaxCountryPreset[] = [
  {
    code: "CA",
    label: "Canada",
    currencyCode: "CAD",
    defaultTaxInclusive: false,
    defaultRegionCode: "BC",
    regions: CANADA_REGIONS,
  },
  {
    code: "US",
    label: "United States",
    currencyCode: "USD",
    defaultTaxInclusive: false,
    defaultRegionCode: "CA",
    regions: US_REGIONS,
  },
  {
    code: "GB",
    label: "United Kingdom",
    currencyCode: "GBP",
    defaultTaxInclusive: true,
    defaultRegionCode: "STD",
    fallbackToDefaultRegion: true,
    regions: UK_REGIONS,
  },
  makeSingleRegionCountry("AU", "Australia", "AUD", "GST", 0.1),
  makeSingleRegionCountry("NZ", "New Zealand", "NZD", "GST", 0.15),
  // EU / EEA — one national standard VAT rate per country (inclusive default).
  makeSingleRegionCountry("DE", "Germany", "EUR", "VAT", 0.19),
  makeSingleRegionCountry("FR", "France", "EUR", "VAT", 0.2),
  makeSingleRegionCountry("NL", "Netherlands", "EUR", "VAT", 0.21),
  makeSingleRegionCountry("IE", "Ireland", "EUR", "VAT", 0.23),
  makeSingleRegionCountry("ES", "Spain", "EUR", "VAT", 0.21),
  makeSingleRegionCountry("IT", "Italy", "EUR", "VAT", 0.22),
  makeSingleRegionCountry("BE", "Belgium", "EUR", "VAT", 0.21),
  makeSingleRegionCountry("AT", "Austria", "EUR", "VAT", 0.2),
  makeSingleRegionCountry("PT", "Portugal", "EUR", "VAT", 0.23),
  makeSingleRegionCountry("PL", "Poland", "PLN", "VAT", 0.23),
  makeSingleRegionCountry("SE", "Sweden", "SEK", "VAT", 0.25),
  makeSingleRegionCountry("NO", "Norway", "NOK", "VAT", 0.25),
  makeSingleRegionCountry("DK", "Denmark", "DKK", "VAT", 0.25),
  makeSingleRegionCountry("FI", "Finland", "EUR", "VAT", 0.255),
  makeSingleRegionCountry("CZ", "Czechia", "CZK", "VAT", 0.21),
  makeSingleRegionCountry("GR", "Greece", "EUR", "VAT", 0.24),
  makeSingleRegionCountry("HU", "Hungary", "HUF", "VAT", 0.27),
  makeSingleRegionCountry("RO", "Romania", "RON", "VAT", 0.21),
  makeSingleRegionCountry("BG", "Bulgaria", "EUR", "VAT", 0.2),
  makeSingleRegionCountry("HR", "Croatia", "EUR", "VAT", 0.25),
  makeSingleRegionCountry("SK", "Slovakia", "EUR", "VAT", 0.23),
  makeSingleRegionCountry("SI", "Slovenia", "EUR", "VAT", 0.22),
  makeSingleRegionCountry("EE", "Estonia", "EUR", "VAT", 0.22),
  makeSingleRegionCountry("LV", "Latvia", "EUR", "VAT", 0.21),
  makeSingleRegionCountry("LT", "Lithuania", "EUR", "VAT", 0.21),
  makeSingleRegionCountry("LU", "Luxembourg", "EUR", "VAT", 0.17),
  makeSingleRegionCountry("MT", "Malta", "EUR", "VAT", 0.18),
  makeSingleRegionCountry("CY", "Cyprus", "EUR", "VAT", 0.19),
  makeSingleRegionCountry("IS", "Iceland", "ISK", "VAT", 0.24),
  makeSingleRegionCountry("LI", "Liechtenstein", "CHF", "VAT", 0.081),
];

export function getCountryPreset(countryCode: string | null | undefined): TaxCountryPreset | null {
  const normalized = (countryCode ?? DEFAULT_COUNTRY_CODE).trim().toUpperCase();
  return TAX_COUNTRY_PRESETS.find((country) => country.code === normalized) ?? null;
}

export function getRegionPreset(
  countryCode: string | null | undefined,
  regionCode: string | null | undefined,
): TaxRegionPreset | null {
  const country = getCountryPreset(countryCode);
  if (!country) return null;
  const normalized = (regionCode ?? "").trim().toUpperCase();
  return country.regions.find((region) => region.code === normalized) ?? null;
}

export function isKnownRegion(
  countryCode: string | null | undefined,
  regionCode: string | null | undefined,
): boolean {
  return getRegionPreset(countryCode, regionCode) !== null;
}

/** Region preset selected when a country is picked (`defaultRegionCode`, else the first row). */
export function getDefaultRegionPreset(
  countryCode: string | null | undefined,
): TaxRegionPreset | null {
  const country = getCountryPreset(countryCode);
  if (!country || country.regions.length === 0) return null;
  return (
    country.regions.find((region) => region.code === country.defaultRegionCode) ??
    country.regions[0] ??
    null
  );
}

/** Region code to pre-select for a country ("BC" Canada, "STD" UK, country code for single-rate countries; "" when unlisted). */
export function getDefaultRegionCode(countryCode: string | null | undefined): string {
  const country = getCountryPreset(countryCode);
  return country?.defaultRegionCode ?? "";
}

/** True when the country has selectable preset regions (dropdown in Profile). */
export function hasRegionPresets(countryCode: string | null | undefined): boolean {
  const country = getCountryPreset(countryCode);
  return (country?.regions.length ?? 0) > 1;
}

/**
 * Auto-default tax mode for a country (v1.11.0): Canada / US are tax-exclusive
 * (tax added at checkout), UK / AU / NZ / EU+EEA are tax-inclusive, and any
 * unlisted country falls back safely to tax-exclusive.
 */
export function getTaxModeDefault(countryCode: string | null | undefined): TaxMode {
  const country = getCountryPreset(countryCode);
  return country?.defaultTaxInclusive ? "inclusive" : "exclusive";
}

/** Normalize a stored/remote tax mode value ("inclusive" | "exclusive" | null). */
export function normalizeTaxMode(value: unknown): TaxMode | null {
  return value === "inclusive" || value === "exclusive" ? value : null;
}

/** Display label for a tax mode ("Tax-exclusive" / "Tax-inclusive"). */
export function getTaxModeLabel(mode: TaxMode): string {
  return mode === "inclusive" ? "Tax-inclusive" : "Tax-exclusive";
}

/**
 * Resolve the region preset for a country + stored region text:
 * - exact region code match (e.g. "BC", "CA", "STD"),
 * - else a case-insensitive match on the region label (legacy free text like "California"),
 * - else the default row for national-rate countries (single-rate countries + UK VAT tiers),
 * - else null for multi-region countries — never guesses a wrong state/province rate
 *   (callers fall back to 0% + the user-editable custom rate).
 */
export function resolveRegionPreset(
  countryCode: string | null | undefined,
  regionCode: string | null | undefined,
): TaxRegionPreset | null {
  const country = getCountryPreset(countryCode);
  if (!country || country.regions.length === 0) return null;
  const exact = getRegionPreset(countryCode, regionCode);
  if (exact) return exact;
  const needle = (regionCode ?? "").trim().toLowerCase();
  if (needle.length > 0) {
    const byLabel = country.regions.find((region) => region.label.toLowerCase() === needle);
    if (byLabel) return byLabel;
  }
  if (country.fallbackToDefaultRegion || country.regions.length === 1) {
    return getDefaultRegionPreset(countryCode);
  }
  return null;
}

export interface TaxRegionOption {
  value: string;
  /** Full province/territory name, e.g. "British Columbia" (dropdown label). */
  name: string;
  label: string;
  hint: string;
}

/** "GST 5% + PST 7%" style breakdown for a region preset. */
export function getTaxRateComponentsLabel(region: TaxRegionPreset): string {
  return region.components
    .map((component) => `${component.label} ${formatTaxRatePercent(component.rate)}`)
    .join(" + ");
}

/** Options for a country: `{ value: "BC", name: "British Columbia", label: "BC — 12%", hint: "British Columbia · GST 5% + PST 7%" }`. */
export function getRegionOptions(
  countryCode: string | null | undefined = DEFAULT_COUNTRY_CODE,
): TaxRegionOption[] {
  const country = getCountryPreset(countryCode);
  if (!country) return [];
  return country.regions.map((region) => ({
    value: region.code,
    name: region.label,
    label: region.summary,
    hint: `${region.label} · ${getTaxRateComponentsLabel(region)}`,
  }));
}

export interface TaxSettings {
  countryCode?: string | null;
  regionCode?: string | null;
  /** Optional override as a fraction (e.g. 0.12) — wins over the preset. */
  customTaxRate?: number | null;
  /** Preferred (v1.11.0): "inclusive" | "exclusive". Falls back to `taxInclusive`, then the country default. */
  taxMode?: TaxMode | null;
  taxInclusive?: boolean | null;
}

export interface EffectiveTaxInfo {
  rate: number;
  label: string;
  isCustom: boolean;
  taxInclusive: boolean;
  /** Resolved tax mode (v1.11.0). */
  taxMode: TaxMode;
}

function resolveTaxMode(settings: TaxSettings): TaxMode {
  const mode = normalizeTaxMode(settings.taxMode);
  if (mode) return mode;
  if (typeof settings.taxInclusive === "boolean") {
    return settings.taxInclusive ? "inclusive" : "exclusive";
  }
  return getTaxModeDefault(settings.countryCode);
}

/** Resolve the tax rate/label/mode for totals (custom override wins). */
export function getEffectiveTaxInfo(settings: TaxSettings): EffectiveTaxInfo {
  const taxMode = resolveTaxMode(settings);
  const taxInclusive = taxMode === "inclusive";
  const custom = settings.customTaxRate;
  if (custom !== null && custom !== undefined && Number.isFinite(custom) && custom >= 0) {
    const rate = roundRate(custom);
    return {
      rate,
      label: `Custom — ${formatTaxRatePercent(rate)}`,
      isCustom: true,
      taxInclusive,
      taxMode,
    };
  }

  const preset = resolveRegionPreset(settings.countryCode, settings.regionCode);
  if (!preset) {
    const country = getCountryPreset(settings.countryCode);
    return {
      rate: 0,
      label: country ? "Choose a region or set a custom rate" : "No tax region",
      isCustom: false,
      taxInclusive,
      taxMode,
    };
  }
  return {
    rate: preset.combinedRate,
    label: `${preset.code} — ${getTaxRateComponentsLabel(preset)} (${formatTaxRatePercent(preset.combinedRate)})`,
    isCustom: false,
    taxInclusive,
    taxMode,
  };
}

export interface InclusiveAmountSplit {
  /** Amount before tax: total / (1 + rate). */
  subtotal: number;
  /** Portion of the total that is tax: total - subtotal. */
  tax: number;
  total: number;
  rate: number;
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Extract the tax already included in an all-in price (v1.11.0):
 * `tax = total - (total / (1 + rate))`. Integer-cent math so
 * `subtotal + tax` always equals the total and the total is never double-charged.
 */
export function splitTaxInclusiveAmount(total: number, rate: number): InclusiveAmountSplit {
  const safeTotal = Number.isFinite(total) ? total : 0;
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0;
  const totalCents = Math.round(safeTotal * 100);
  if (safeRate <= 0 || totalCents <= 0) {
    return { subtotal: fromCents(totalCents), tax: 0, total: fromCents(totalCents), rate: safeRate };
  }
  const subtotalCents = Math.round(totalCents / (1 + safeRate));
  return {
    subtotal: fromCents(subtotalCents),
    tax: fromCents(totalCents - subtotalCents),
    total: fromCents(totalCents),
    rate: safeRate,
  };
}

export type CustomTaxRateParseResult =
  | { ok: true; rate: number | null }
  | { ok: false; error: string };

/** Parse the optional custom tax rate input (percent; blank = use the preset). */
export function parseCustomTaxRateInput(input: string): CustomTaxRateParseResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) return { ok: true, rate: null };

  const cleaned = trimmed.replace(/%/g, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return {
      ok: false,
      error: "Enter a tax rate like 12 or 14.975, or leave it blank to use the region preset.",
    };
  }
  const percent = Number(cleaned);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return { ok: false, error: "Custom tax rate must be between 0 and 100." };
  }
  return { ok: true, rate: roundRate(percent / 100) };
}

/** Format a stored fraction back into the percent input ("" when unset). */
export function formatCustomTaxRateInput(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return "";
  const percent = Math.round(rate * 100 * 1000) / 1000;
  return String(percent);
}
