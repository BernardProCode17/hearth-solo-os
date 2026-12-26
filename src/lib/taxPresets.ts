/**
 * Data-driven tax presets for Buying / Purchase List + expense totals.
 *
 * v1.11.2 — **12 launch countries**, each with a real geographic
 * state/region list that carries its tax/VAT rate automatically:
 * Canada (13 provinces/territories), United States (50 states + DC),
 * United Kingdom (4 nations, 20% VAT), Australia (8 states/territories,
 * 10% GST), New Zealand (16 regions, 15% GST), Ireland (4 provinces, 23%),
 * Netherlands (12 provinces, 21%), Sweden (21 counties, 25%), Norway
 * (15 counties, 25%), Denmark (5 regions, 25%), Germany (16 Bundesländer,
 * 19%), France (13 régions, 20%). The other EU/EEA countries are archived in
 * a commented block below for a later update. Rates are fractions
 * (`0.12` = 12%). Reduced/zero VAT (e.g. UK 5% / 0%) lives in the Tax
 * section as a rate override — never as a region row.
 */

import type { TaxMode } from "@/types/contracts";

export interface TaxComponent {
  label: string;
  rate: number;
}

export interface TaxRegionPreset {
  code: string;
  label: string;
  /** Short chip label, e.g. "BC — 12%" or "ENG — 20%". */
  summary: string;
  components: TaxComponent[];
  combinedRate: number;
  note?: string;
}

/** Quick Tax-section rate override (e.g. UK reduced 5% / zero-rated 0%). */
export interface TaxRateOverride {
  label: string;
  /** Percent value written into the custom tax rate field (5 → 5% = 0.05). */
  percent: number;
}

export interface TaxCountryPreset {
  code: string;
  label: string;
  currencyCode: string;
  /** Auto-default tax mode for this country: false = exclusive (CA/US), true = inclusive (UK/AU/NZ/IE/NL/SE/NO/DK/DE/FR). */
  defaultTaxInclusive: boolean;
  /** Geographic region code selected when the country is picked (e.g. "BC", "CA", "ENG"). */
  defaultRegionCode: string;
  /** Field label for the region dropdown (e.g. "Province / territory", "State", "Nation"). */
  regionLabel: string;
  /**
   * True for national-rate countries: an unmatched stored region falls back to
   * `defaultRegionCode` (same national rate, so legacy/blank values stay
   * correct). Canada / US leave this off so an unknown province/state never
   * guesses a wrong rate (0% + custom override instead).
   */
  fallbackToDefaultRegion?: boolean;
  /** Optional quick rate overrides shown in Profile → Tax (separate from the address). */
  rateOverrides?: TaxRateOverride[];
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

/**
 * Geographic regions for a national-rate country: every region carries the
 * same national rate (UK VAT, AU/NZ GST, EU VAT).
 */
function makeNationalRegions(
  entries: Array<[string, string]>,
  taxLabel: string,
  rate: number,
): TaxRegionPreset[] {
  return entries.map(([code, name]) => makeRegion(code, name, [{ label: taxLabel, rate }]));
}

interface NationalCountryArgs {
  code: string;
  label: string;
  currencyCode: string;
  /** Field label for the region dropdown (e.g. "Nation", "State / territory", "County"). */
  regionLabel: string;
  taxLabel: string;
  rate: number;
  defaultRegionCode: string;
  regions: Array<[string, string]>;
  rateOverrides?: TaxRateOverride[];
}

/**
 * National-rate country helper: a real geographic region list where every
 * region carries the same national rate. `fallbackToDefaultRegion` keeps
 * legacy stored values (old single-region codes, UK VAT tiers) resolving to
 * the default region with the correct national rate.
 */
function makeNationalCountry(args: NationalCountryArgs): TaxCountryPreset {
  return {
    code: args.code,
    label: args.label,
    currencyCode: args.currencyCode,
    defaultTaxInclusive: true,
    defaultRegionCode: args.defaultRegionCode,
    regionLabel: args.regionLabel,
    fallbackToDefaultRegion: true,
    ...(args.rateOverrides ? { rateOverrides: args.rateOverrides } : {}),
    regions: makeNationalRegions(args.regions, args.taxLabel, args.rate),
  };
}

// ------------------------------------------------------------
// Geographic regions for the national-rate launch countries.
// Names are the real geographic state / region names — never VAT tiers.
// ------------------------------------------------------------

/** United Kingdom — the four nations, all at the 20% standard VAT rate. */
const GB_NATION_NAMES: Array<[string, string]> = [
  ["ENG", "England"],
  ["SCT", "Scotland"],
  ["WLS", "Wales"],
  ["NIR", "Northern Ireland"],
];

/** Australia — 8 states and territories (10% GST). */
const AU_STATE_NAMES: Array<[string, string]> = [
  ["NSW", "New South Wales"],
  ["VIC", "Victoria"],
  ["QLD", "Queensland"],
  ["WA", "Western Australia"],
  ["SA", "South Australia"],
  ["TAS", "Tasmania"],
  ["ACT", "Australian Capital Territory"],
  ["NT", "Northern Territory"],
];

/** New Zealand — 16 regions (15% GST). */
const NZ_REGION_NAMES: Array<[string, string]> = [
  ["NTL", "Northland"],
  ["AUK", "Auckland"],
  ["WKO", "Waikato"],
  ["BOP", "Bay of Plenty"],
  ["GIS", "Gisborne"],
  ["HKB", "Hawke's Bay"],
  ["TKI", "Taranaki"],
  ["MWT", "Manawatū-Whanganui"],
  ["WGN", "Wellington"],
  ["TAS", "Tasman"],
  ["NSN", "Nelson"],
  ["MBH", "Marlborough"],
  ["WTC", "West Coast"],
  ["CAN", "Canterbury"],
  ["OTA", "Otago"],
  ["STL", "Southland"],
];

/** Ireland — 4 provinces (23% VAT). */
const IE_PROVINCE_NAMES: Array<[string, string]> = [
  ["L", "Leinster"],
  ["M", "Munster"],
  ["C", "Connacht"],
  ["U", "Ulster"],
];

/** Netherlands — 12 provinces (21% VAT). */
const NL_PROVINCE_NAMES: Array<[string, string]> = [
  ["DR", "Drenthe"],
  ["FL", "Flevoland"],
  ["FR", "Friesland"],
  ["GE", "Gelderland"],
  ["GR", "Groningen"],
  ["LI", "Limburg"],
  ["NB", "Noord-Brabant"],
  ["NH", "Noord-Holland"],
  ["OV", "Overijssel"],
  ["UT", "Utrecht"],
  ["ZE", "Zeeland"],
  ["ZH", "Zuid-Holland"],
];

/** Sweden — 21 counties (25% VAT), official letter codes. */
const SE_COUNTY_NAMES: Array<[string, string]> = [
  ["AB", "Stockholm"],
  ["C", "Uppsala"],
  ["D", "Södermanland"],
  ["E", "Östergötland"],
  ["F", "Jönköping"],
  ["G", "Kronoberg"],
  ["H", "Kalmar"],
  ["I", "Gotland"],
  ["K", "Blekinge"],
  ["M", "Skåne"],
  ["N", "Halland"],
  ["O", "Västra Götaland"],
  ["S", "Värmland"],
  ["T", "Örebro"],
  ["U", "Västmanland"],
  ["W", "Dalarna"],
  ["X", "Gävleborg"],
  ["Y", "Västernorrland"],
  ["Z", "Jämtland"],
  ["AC", "Västerbotten"],
  ["BD", "Norrbotten"],
];

/** Norway — 15 counties (25% VAT). */
const NO_COUNTY_NAMES: Array<[string, string]> = [
  ["OS", "Oslo"],
  ["AK", "Akershus"],
  ["BU", "Buskerud"],
  ["OF", "Østfold"],
  ["IN", "Innlandet"],
  ["VF", "Vestfold"],
  ["TE", "Telemark"],
  ["AG", "Agder"],
  ["RO", "Rogaland"],
  ["VL", "Vestland"],
  ["MR", "Møre og Romsdal"],
  ["TL", "Trøndelag"],
  ["ND", "Nordland"],
  ["TS", "Troms"],
  ["FM", "Finnmark"],
];

/** Denmark — 5 regions (25% VAT). */
const DK_REGION_NAMES: Array<[string, string]> = [
  ["H", "Hovedstaden"],
  ["S", "Sjælland"],
  ["SD", "Syddanmark"],
  ["MJ", "Midtjylland"],
  ["NJ", "Nordjylland"],
];

/** Germany — 16 Bundesländer (19% VAT). */
const DE_STATE_NAMES: Array<[string, string]> = [
  ["BW", "Baden-Württemberg"],
  ["BY", "Bayern"],
  ["BE", "Berlin"],
  ["BB", "Brandenburg"],
  ["HB", "Bremen"],
  ["HH", "Hamburg"],
  ["HE", "Hessen"],
  ["MV", "Mecklenburg-Vorpommern"],
  ["NI", "Niedersachsen"],
  ["NW", "Nordrhein-Westfalen"],
  ["RP", "Rheinland-Pfalz"],
  ["SL", "Saarland"],
  ["SN", "Sachsen"],
  ["ST", "Sachsen-Anhalt"],
  ["SH", "Schleswig-Holstein"],
  ["TH", "Thüringen"],
];

/** France — 13 metropolitan régions (20% VAT). */
const FR_REGION_NAMES: Array<[string, string]> = [
  ["ARA", "Auvergne-Rhône-Alpes"],
  ["BFC", "Bourgogne-Franche-Comté"],
  ["BRE", "Bretagne"],
  ["CVL", "Centre-Val de Loire"],
  ["COR", "Corse"],
  ["GES", "Grand Est"],
  ["HDF", "Hauts-de-France"],
  ["IDF", "Île-de-France"],
  ["NOR", "Normandie"],
  ["NAQ", "Nouvelle-Aquitaine"],
  ["OCC", "Occitanie"],
  ["PDL", "Pays de la Loire"],
  ["PAC", "Provence-Alpes-Côte d'Azur"],
];


/**
 * The 12 launch countries (v1.11.2). Canada and the US keep per-region rates;
 * every other launch country lists its real geographic regions and attaches the
 * national rate to each one. New countries = append a row here (plus the
 * country option in `regionalTypes.ts`) — no helper changes needed.
 */
export const TAX_COUNTRY_PRESETS: TaxCountryPreset[] = [
  {
    code: "CA",
    label: "Canada",
    currencyCode: "CAD",
    defaultTaxInclusive: false,
    defaultRegionCode: "BC",
    regionLabel: "Province / territory",
    regions: CANADA_REGIONS,
  },
  {
    code: "US",
    label: "United States",
    currencyCode: "USD",
    defaultTaxInclusive: false,
    defaultRegionCode: "CA",
    regionLabel: "State",
    regions: US_REGIONS,
  },
  makeNationalCountry({
    code: "GB",
    label: "United Kingdom",
    currencyCode: "GBP",
    regionLabel: "Nation",
    taxLabel: "VAT",
    rate: 0.2,
    defaultRegionCode: "ENG",
    regions: GB_NATION_NAMES,
    // Reduced / zero VAT live in the Tax section as a rate override, never as a region.
    rateOverrides: [
      { label: "Reduced 5%", percent: 5 },
      { label: "Zero-rated 0%", percent: 0 },
    ],
  }),
  makeNationalCountry({
    code: "AU",
    label: "Australia",
    currencyCode: "AUD",
    regionLabel: "State / territory",
    taxLabel: "GST",
    rate: 0.1,
    defaultRegionCode: "NSW",
    regions: AU_STATE_NAMES,
  }),
  makeNationalCountry({
    code: "NZ",
    label: "New Zealand",
    currencyCode: "NZD",
    regionLabel: "Region",
    taxLabel: "GST",
    rate: 0.15,
    defaultRegionCode: "AUK",
    regions: NZ_REGION_NAMES,
  }),
  makeNationalCountry({
    code: "IE",
    label: "Ireland",
    currencyCode: "EUR",
    regionLabel: "Province",
    taxLabel: "VAT",
    rate: 0.23,
    defaultRegionCode: "L",
    regions: IE_PROVINCE_NAMES,
  }),
  makeNationalCountry({
    code: "NL",
    label: "Netherlands",
    currencyCode: "EUR",
    regionLabel: "Province",
    taxLabel: "VAT",
    rate: 0.21,
    defaultRegionCode: "NH",
    regions: NL_PROVINCE_NAMES,
  }),
  makeNationalCountry({
    code: "SE",
    label: "Sweden",
    currencyCode: "SEK",
    regionLabel: "County",
    taxLabel: "VAT",
    rate: 0.25,
    defaultRegionCode: "AB",
    regions: SE_COUNTY_NAMES,
  }),
  makeNationalCountry({
    code: "NO",
    label: "Norway",
    currencyCode: "NOK",
    regionLabel: "County",
    taxLabel: "VAT",
    rate: 0.25,
    defaultRegionCode: "OS",
    regions: NO_COUNTY_NAMES,
  }),
  makeNationalCountry({
    code: "DK",
    label: "Denmark",
    currencyCode: "DKK",
    regionLabel: "Region",
    taxLabel: "VAT",
    rate: 0.25,
    defaultRegionCode: "H",
    regions: DK_REGION_NAMES,
  }),
  makeNationalCountry({
    code: "DE",
    label: "Germany",
    currencyCode: "EUR",
    regionLabel: "State (Bundesland)",
    taxLabel: "VAT",
    rate: 0.19,
    defaultRegionCode: "BE",
    regions: DE_STATE_NAMES,
  }),
  makeNationalCountry({
    code: "FR",
    label: "France",
    currencyCode: "EUR",
    regionLabel: "Region",
    taxLabel: "VAT",
    rate: 0.2,
    defaultRegionCode: "IDF",
    regions: FR_REGION_NAMES,
  }),
];

// ============================================================
// ARCHIVED COUNTRIES (v1.11.2) — the rest of the EU/EEA, saved for a later
// update. Re-enable by uncommenting this helper + the rows you want, adding a
// real geographic region list like the 12 launch countries above, and the
// matching option in `src/lib/regionalTypes.ts`.
// ============================================================
// function makeArchivedNationalCountry(
//   code: string,
//   label: string,
//   currencyCode: string,
//   taxLabel: string,
//   rate: number,
// ): TaxCountryPreset {
//   return {
//     code,
//     label,
//     currencyCode,
//     defaultTaxInclusive: true,
//     defaultRegionCode: code,
//     regionLabel: "Region",
//     fallbackToDefaultRegion: true,
//     regions: [makeRegion(code, `${label} — ${taxLabel}`, [{ label: taxLabel, rate }])],
//   };
// }
//
// // ES — Spain 21% · IT — Italy 22% · BE — Belgium 21% · AT — Austria 20%
// // PT — Portugal 23% · PL — Poland 23% · FI — Finland 25.5% · CZ — Czechia 21%
// // GR — Greece 24% · HU — Hungary 27% · RO — Romania 21% · BG — Bulgaria 20%
// // HR — Croatia 25% · SK — Slovakia 23% · SI — Slovenia 22% · EE — Estonia 22%
// // LV — Latvia 21% · LT — Lithuania 21% · LU — Luxembourg 17% · MT — Malta 18%
// // CY — Cyprus 19% · IS — Iceland 24% · LI — Liechtenstein 8.1%
// //
// // makeArchivedNationalCountry("ES", "Spain", "EUR", "VAT", 0.21),
// // makeArchivedNationalCountry("IT", "Italy", "EUR", "VAT", 0.22),
// // makeArchivedNationalCountry("BE", "Belgium", "EUR", "VAT", 0.21),
// // makeArchivedNationalCountry("AT", "Austria", "EUR", "VAT", 0.2),
// // makeArchivedNationalCountry("PT", "Portugal", "EUR", "VAT", 0.23),
// // makeArchivedNationalCountry("PL", "Poland", "PLN", "VAT", 0.23),
// // makeArchivedNationalCountry("FI", "Finland", "EUR", "VAT", 0.255),
// // makeArchivedNationalCountry("CZ", "Czechia", "CZK", "VAT", 0.21),
// // makeArchivedNationalCountry("GR", "Greece", "EUR", "VAT", 0.24),
// // makeArchivedNationalCountry("HU", "Hungary", "HUF", "VAT", 0.27),
// // makeArchivedNationalCountry("RO", "Romania", "RON", "VAT", 0.21),
// // makeArchivedNationalCountry("BG", "Bulgaria", "EUR", "VAT", 0.2),
// // makeArchivedNationalCountry("HR", "Croatia", "EUR", "VAT", 0.25),
// // makeArchivedNationalCountry("SK", "Slovakia", "EUR", "VAT", 0.23),
// // makeArchivedNationalCountry("SI", "Slovenia", "EUR", "VAT", 0.22),
// // makeArchivedNationalCountry("EE", "Estonia", "EUR", "VAT", 0.22),
// // makeArchivedNationalCountry("LV", "Latvia", "EUR", "VAT", 0.21),
// // makeArchivedNationalCountry("LT", "Lithuania", "EUR", "VAT", 0.21),
// // makeArchivedNationalCountry("LU", "Luxembourg", "EUR", "VAT", 0.17),
// // makeArchivedNationalCountry("MT", "Malta", "EUR", "VAT", 0.18),
// // makeArchivedNationalCountry("CY", "Cyprus", "EUR", "VAT", 0.19),
// // makeArchivedNationalCountry("IS", "Iceland", "ISK", "VAT", 0.24),
// // makeArchivedNationalCountry("LI", "Liechtenstein", "CHF", "VAT", 0.081),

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
 * Field label for the Profile region dropdown (v1.11.2):
 * "Province / territory" (CA), "State" (US), "Nation" (GB),
 * "State / territory" (AU), "Region" (NZ/DK/FR), "Province" (IE/NL),
 * "County" (SE/NO), "State (Bundesland)" (DE); any other country falls back to
 * "Region / state" (free text).
 */
export function getRegionFieldLabel(countryCode: string | null | undefined): string {
  return getCountryPreset(countryCode)?.regionLabel ?? "Region / state";
}

/**
 * Postal-code field label per country (v1.11.2):
 * "ZIP code" (US) · "Postcode" (GB, AU, NZ, IE) · "Postal code" (CA + others).
 */
export function getPostalCodeLabel(countryCode: string | null | undefined): string {
  const normalized = (countryCode ?? DEFAULT_COUNTRY_CODE).trim().toUpperCase();
  if (normalized === "US") return "ZIP code";
  if (["GB", "AU", "NZ", "IE"].includes(normalized)) return "Postcode";
  return "Postal code";
}

/** Placeholder for the postal-code field per country. */
export function getPostalCodePlaceholder(countryCode: string | null | undefined): string {
  const normalized = (countryCode ?? DEFAULT_COUNTRY_CODE).trim().toUpperCase();
  if (normalized === "US") return "e.g. 94103";
  if (normalized === "GB") return "e.g. SW1A 1AA";
  if (normalized === "AU") return "e.g. 2000";
  if (normalized === "NZ") return "e.g. 1010";
  if (normalized === "IE") return "e.g. D02 X285";
  if (normalized === "NL") return "e.g. 1012 AB";
  if (normalized === "SE") return "e.g. 111 22";
  if (normalized === "NO") return "e.g. 0150";
  if (normalized === "DK") return "e.g. 1050";
  if (normalized === "DE") return "e.g. 10115";
  if (normalized === "FR") return "e.g. 75001";
  return "e.g. V6B 1A1";
}

/** Quick rate overrides for Profile → Tax (v1.11.2: UK reduced 5% / zero-rated 0%). */
export function getRegionRateOverrides(countryCode: string | null | undefined): TaxRateOverride[] {
  return getCountryPreset(countryCode)?.rateOverrides ?? [];
}

/**
 * Auto-default tax mode for a country (v1.11.2): Canada / US are tax-exclusive
 * (tax added at checkout), UK / AU / NZ / IE / NL / SE / NO / DK / DE / FR are
 * tax-inclusive, and any unlisted country falls back safely to tax-exclusive.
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
 * - exact region code match (e.g. "BC", "CA", "ENG"),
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
