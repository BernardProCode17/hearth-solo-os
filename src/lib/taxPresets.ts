/**
 * Data-driven regional tax presets for the Buying / Purchase List totals.
 * Canada (13 provinces/territories) ships now; adding US, UK, AU, or EU
 * presets later only needs new rows in `TAX_COUNTRY_PRESETS` — no schema or
 * helper changes. Rates are fractions (`0.12` = 12%).
 */

export interface TaxComponent {
  label: string;
  rate: number;
}

export interface TaxRegionPreset {
  code: string;
  label: string;
  /** Short chip label, e.g. "BC — 12%". */
  summary: string;
  components: TaxComponent[];
  combinedRate: number;
  note?: string;
}

export interface TaxCountryPreset {
  code: string;
  label: string;
  currencyCode: string;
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

/** Future countries (US, UK, AU, EU) can be appended here as data rows only. */
export const TAX_COUNTRY_PRESETS: TaxCountryPreset[] = [
  { code: "CA", label: "Canada", currencyCode: "CAD", regions: CANADA_REGIONS },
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
  taxInclusive?: boolean | null;
}

export interface EffectiveTaxInfo {
  rate: number;
  label: string;
  isCustom: boolean;
  taxInclusive: boolean;
}

/** Resolve the tax rate/label for Buying totals (custom override wins). */
export function getEffectiveTaxInfo(settings: TaxSettings): EffectiveTaxInfo {
  const taxInclusive = Boolean(settings.taxInclusive);
  const custom = settings.customTaxRate;
  if (custom !== null && custom !== undefined && Number.isFinite(custom) && custom >= 0) {
    const rate = roundRate(custom);
    return {
      rate,
      label: `Custom — ${formatTaxRatePercent(rate)}`,
      isCustom: true,
      taxInclusive,
    };
  }

  const preset = getRegionPreset(settings.countryCode, settings.regionCode);
  if (!preset) {
    return { rate: 0, label: "No tax region", isCustom: false, taxInclusive };
  }
  return {
    rate: preset.combinedRate,
    label: `${preset.code} — ${getTaxRateComponentsLabel(preset)} (${formatTaxRatePercent(preset.combinedRate)})`,
    isCustom: false,
    taxInclusive,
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
