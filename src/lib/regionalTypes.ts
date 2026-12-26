import type { DocumentType, IdCardType } from "@/types/contracts";

/**
 * Regional ID Card + Vault document type sets (v1.9.0, Batch 3): option order
 * and labels follow the user's country (`profiles.country_code`, CA default).
 * Keys are stable and stored in `id_cards.card_type` / `documents.doc_type`;
 * legacy keys stay valid forever (migration 022 expands the SQL checks).
 */

export const DEFAULT_COUNTRY_CODE = "CA";

export interface CountryOption {
  value: string;
  label: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { value: "CA", label: "Canada" },
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "AU", label: "Australia" },
  { value: "NZ", label: "New Zealand" },
  { value: "IE", label: "Ireland" },
  { value: "NL", label: "Netherlands" },
  { value: "SE", label: "Sweden" },
  { value: "NO", label: "Norway" },
  { value: "DK", label: "Denmark" },
  { value: "DE", label: "Germany" },
  { value: "FR", label: "France" },
  // ============================================================
  // ARCHIVED COUNTRIES (v1.11.2) — extra EU/EEA countries kept for a later
  // update. Re-enable together with the matching preset row in
  // `src/lib/taxPresets.ts` (and give each a real geographic region list).
  // ============================================================
  // { value: "BE", label: "Belgium" },
  // { value: "LU", label: "Luxembourg" },
  // { value: "AT", label: "Austria" },
  // { value: "ES", label: "Spain" },
  // { value: "PT", label: "Portugal" },
  // { value: "IT", label: "Italy" },
  // { value: "GR", label: "Greece" },
  // { value: "MT", label: "Malta" },
  // { value: "CY", label: "Cyprus" },
  // { value: "FI", label: "Finland" },
  // { value: "IS", label: "Iceland" },
  // { value: "EE", label: "Estonia" },
  // { value: "LV", label: "Latvia" },
  // { value: "LT", label: "Lithuania" },
  // { value: "PL", label: "Poland" },
  // { value: "CZ", label: "Czechia" },
  // { value: "SK", label: "Slovakia" },
  // { value: "SI", label: "Slovenia" },
  // { value: "HR", label: "Croatia" },
  // { value: "HU", label: "Hungary" },
  // { value: "RO", label: "Romania" },
  // { value: "BG", label: "Bulgaria" },
  // { value: "LI", label: "Liechtenstein" },
];

const NORDIC_CODES = ["SE", "NO", "DK", "FI"];

/** Upper-case + UK → GB alias; blank → CA default. */
export function normalizeCountryCode(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toUpperCase();
  if (raw.length === 0) return DEFAULT_COUNTRY_CODE;
  if (raw === "UK") return "GB";
  return raw;
}

export function isKnownCountry(value: string | null | undefined): boolean {
  return COUNTRY_OPTIONS.some((option) => option.value === normalizeCountryCode(value));
}

export function getCountryLabel(value: string | null | undefined): string {
  const code = normalizeCountryCode(value);
  return COUNTRY_OPTIONS.find((option) => option.value === code)?.label ?? "Other";
}

/** Country options with the current value appended when it is not listed. */
export function getCountryOptions(current?: string | null): CountryOption[] {
  const code = normalizeCountryCode(current);
  if (COUNTRY_OPTIONS.some((option) => option.value === code)) return [...COUNTRY_OPTIONS];
  return [...COUNTRY_OPTIONS, { value: code, label: code }];
}

export const ID_CARD_TYPE_LABELS: Record<IdCardType, string> = {
  passport: "Passport",
  drivers_license: "Driver's licence",
  health_card: "Health card",
  national_id: "National ID",
  student_id: "Student ID",
  photo_id: "Photo ID",
  tax_card: "Tax / ID number card",
  residence_permit: "Residence permit",
  medicare_card: "Medicare card",
  military_id: "Military ID",
  senior_card: "Senior card",
  transit_card: "Transit card",
  other: "Other",
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  id: "ID",
  lease: "Lease",
  insurance: "Insurance",
  medical: "Medical",
  pet: "Pet",
  warranty: "Warranty",
  tax: "Tax",
  passport: "Passport",
  drivers_licence: "Driving licence",
  birth_certificate: "Birth certificate",
  marriage_certificate: "Marriage certificate",
  citizenship: "Citizenship document",
  immigration: "Immigration document",
  health_card: "Health card",
  benefits: "Benefits letter",
  pension: "Pension",
  employment: "Employment letter",
  education: "Education document",
  vehicle_registration: "Vehicle registration",
  utility_bill: "Utility bill",
  bank_statement: "Bank statement",
  mortgage: "Mortgage",
  tenancy: "Tenancy agreement",
  council_tax: "Council tax",
  other: "Other",
};

export function isIdCardType(value: unknown): value is IdCardType {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(ID_CARD_TYPE_LABELS, value);
}

export function isDocumentType(value: unknown): value is DocumentType {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_LABELS, value);
}

export function getIdCardTypeLabel(type: string | null | undefined): string {
  return isIdCardType(type) ? ID_CARD_TYPE_LABELS[type] : ID_CARD_TYPE_LABELS.other;
}

export function getDocumentTypeLabel(type: string | null | undefined): string {
  return isDocumentType(type) ? DOCUMENT_TYPE_LABELS[type] : DOCUMENT_TYPE_LABELS.other;
}

export interface RegionalTypeOption<T extends string> {
  value: T;
  label: string;
}

type IdEntry = [IdCardType, string];
type DocEntry = [DocumentType, string];

const NORDIC_ID: IdEntry[] = [
  ["passport", "Passport"],
  ["national_id", "National ID card"],
  ["drivers_license", "Driving licence"],
  ["tax_card", "Personal identity card"],
  ["residence_permit", "EU residence permit"],
  ["health_card", "Health card"],
  ["student_id", "Student ID"],
  ["other", "Other"],
];

const ID_BY_COUNTRY: Record<string, IdEntry[]> = {
  CA: [
    ["passport", "Passport"],
    ["drivers_license", "Driver's licence"],
    ["photo_id", "Provincial photo ID"],
    ["health_card", "Health card (provincial)"],
    ["tax_card", "SIN card / letter"],
    ["residence_permit", "PR card"],
    ["student_id", "Student ID"],
    ["other", "Other"],
  ],
  US: [
    ["passport", "Passport"],
    ["drivers_license", "Driver's licence"],
    ["photo_id", "State ID"],
    ["tax_card", "Social Security card"],
    ["medicare_card", "Medicare card"],
    ["health_card", "Health insurance card"],
    ["student_id", "Student ID"],
    ["military_id", "Military ID"],
    ["other", "Other"],
  ],
  GB: [
    ["passport", "Passport"],
    ["drivers_license", "Driving licence"],
    ["health_card", "NHS / health card"],
    ["residence_permit", "BRP / visa"],
    ["national_id", "National ID"],
    ["tax_card", "National Insurance card"],
    ["student_id", "Student ID"],
    ["other", "Other"],
  ],
  AU: [
    ["passport", "Passport"],
    ["drivers_license", "Driver licence"],
    ["photo_id", "Proof of age / photo card"],
    ["medicare_card", "Medicare card"],
    ["health_card", "Health care card"],
    ["tax_card", "Tax file number"],
    ["student_id", "Student ID"],
    ["other", "Other"],
  ],
  IE: [
    ["passport", "Passport"],
    ["drivers_license", "Driving licence"],
    ["national_id", "Public Services Card"],
    ["residence_permit", "Irish Residence Permit"],
    ["health_card", "Medical card"],
    ["tax_card", "Tax card"],
    ["student_id", "Student ID"],
    ["other", "Other"],
  ],
  NL: [
    ["passport", "Passport"],
    ["national_id", "Dutch ID card"],
    ["drivers_license", "Driving licence"],
    ["tax_card", "BSN card"],
    ["residence_permit", "Residence permit"],
    ["health_card", "Health insurance card"],
    ["student_id", "Student ID"],
    ["other", "Other"],
  ],
};

function docs(
  order: DocumentType[],
  overrides: Partial<Record<DocumentType, string>> = {},
): DocEntry[] {
  return order.map(
    (value) => [value, overrides[value] ?? DOCUMENT_TYPE_LABELS[value]] as DocEntry,
  );
}

const DOC_ORDER: DocumentType[] = [
  "lease",
  "insurance",
  "vehicle_registration",
  "drivers_licence",
  "passport",
  "birth_certificate",
  "marriage_certificate",
  "citizenship",
  "immigration",
  "tax",
  "employment",
  "education",
  "utility_bill",
  "bank_statement",
  "mortgage",
  "medical",
  "health_card",
  "benefits",
  "pension",
  "pet",
  "warranty",
  "id",
  "other",
];

const NORDIC_DOC = docs(DOC_ORDER, {
  immigration: "Residence permit",
  employment: "Employment contract",
});

const DOC_BY_COUNTRY: Record<string, DocEntry[]> = {
  CA: docs(DOC_ORDER, {
    tax: "Tax return / NOA",
    employment: "Employment letter",
    health_card: "Health card (provincial)",
    pension: "Pension document",
  }),
  US: docs(DOC_ORDER, {
    citizenship: "Citizenship / naturalisation",
    health_card: "Health insurance card",
    pension: "Pension / retirement",
  }),
  GB: docs(["tenancy", "council_tax", ...DOC_ORDER], {
    tenancy: "Tenancy agreement",
    council_tax: "Council tax",
    vehicle_registration: "V5C log book",
    citizenship: "Naturalisation certificate",
    immigration: "Visa / BRP",
    tax: "Tax / P60",
    health_card: "NHS letter",
  }),
  AU: docs(DOC_ORDER, {
    drivers_licence: "Driver licence",
    immigration: "Visa",
    health_card: "Medicare / health card",
  }),
  IE: docs(["tenancy", ...DOC_ORDER], {
    drivers_licence: "Driving licence",
    immigration: "IRP / visa",
    health_card: "Medical card",
    citizenship: "Naturalisation certificate",
  }),
  NL: docs(DOC_ORDER, {
    lease: "Huurovereenkomst",
    vehicle_registration: "Kentekenbewijs",
    immigration: "Residence permit",
    employment: "Employment contract",
    health_card: "Health insurance card",
  }),
};

function withCurrent<T extends string>(
  list: RegionalTypeOption<T>[],
  currentValue: string | null | undefined,
  labelFor: (value: string) => string | null,
): RegionalTypeOption<T>[] {
  const current = (currentValue ?? "").trim().toLowerCase();
  if (!current || list.some((option) => option.value === current)) return list;
  const label = labelFor(current);
  if (!label) return list;
  const next = [...list];
  const otherIndex = next.findIndex((option) => option.value === "other");
  const entry = { value: current as T, label };
  if (otherIndex >= 0) next.splice(otherIndex, 0, entry);
  else next.push(entry);
  return next;
}

/** Ordered ID card type chips for a country (regional first, Other last). */
export function getRegionalIdCardTypeOptions(
  countryCode: string | null | undefined,
  currentValue?: string | null,
): RegionalTypeOption<IdCardType>[] {
  const code = normalizeCountryCode(countryCode);
  const fallbackId = ID_BY_COUNTRY.CA ?? NORDIC_ID;
  const entries: IdEntry[] =
    ID_BY_COUNTRY[code] ?? (NORDIC_CODES.includes(code) ? NORDIC_ID : fallbackId);
  const list: RegionalTypeOption<IdCardType>[] = entries.map(([value, label]) => ({ value, label }));
  return withCurrent(list, currentValue, (value) => (isIdCardType(value) ? ID_CARD_TYPE_LABELS[value] : null));
}

/** Ordered Vault document type chips for a country (regional first, Other last). */
export function getRegionalDocumentTypeOptions(
  countryCode: string | null | undefined,
  currentValue?: string | null,
): RegionalTypeOption<DocumentType>[] {
  const code = normalizeCountryCode(countryCode);
  const fallbackDoc = DOC_BY_COUNTRY.CA ?? NORDIC_DOC;
  const entries: DocEntry[] =
    DOC_BY_COUNTRY[code] ?? (NORDIC_CODES.includes(code) ? NORDIC_DOC : fallbackDoc);
  const list: RegionalTypeOption<DocumentType>[] = entries.map(([value, label]) => ({ value, label }));
  return withCurrent(list, currentValue, (value) =>
    isDocumentType(value) ? DOCUMENT_TYPE_LABELS[value] : null,
  );
}
