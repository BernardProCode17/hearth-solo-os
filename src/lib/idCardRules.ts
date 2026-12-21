import { parseIsoDateInput } from "@/lib/quickCreateRules";
import { formatShortDate } from "@/lib/taskRules";
import { diffDaysIso } from "@/lib/workRules";
import type { IdCardType, IsoDate, IsoTimestamp } from "@/types/contracts";

/**
 * Pure ID card rules (v1.4): option lists, draft validation, expiry countdown
 * warnings (90-day window), and document-number masking. ID numbers are masked
 * by default in the UI (tap-to-reveal) — `maskDocumentNumber` is the single
 * source for the masked display.
 */

export const ID_CARD_TYPE_OPTIONS: { value: IdCardType; label: string }[] = [
  { value: "passport", label: "Passport" },
  { value: "drivers_license", label: "Driver's licence" },
  { value: "health_card", label: "Health card" },
  { value: "national_id", label: "National ID" },
  { value: "student_id", label: "Student ID" },
  { value: "other", label: "Other" },
];

/** Cards expiring within this many days raise an "Expiring soon" warning. */
export const ID_EXPIRY_WARNING_DAYS = 90;

export function isIdCardType(value: unknown): value is IdCardType {
  return (
    typeof value === "string" && ID_CARD_TYPE_OPTIONS.some((option) => option.value === value)
  );
}

export function getIdCardTypeLabel(type: string | null | undefined): string {
  const match = ID_CARD_TYPE_OPTIONS.find((option) => option.value === type);
  return match?.label ?? "Other";
}

// ------------------------------------------------------------------
// Masking (ID numbers are masked by default; tap the eye to reveal)
// ------------------------------------------------------------------

/**
 * Mask an ID/document number: only the last 4 characters stay visible.
 * Values of 4 characters or fewer are fully masked; blank → null.
 */
export function maskDocumentNumber(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length <= 4) return "•".repeat(trimmed.length);
  return `${"•".repeat(trimmed.length - 4)}${trimmed.slice(-4)}`;
}

/** Display value for the document number: masked unless explicitly revealed. */
export function getDocumentNumberDisplay(
  value: string | null | undefined,
  revealed: boolean,
): string | null {
  const trimmed = (value ?? "").trim();
  if (trimmed.length === 0) return null;
  return revealed ? trimmed : maskDocumentNumber(trimmed);
}

// ------------------------------------------------------------------
// Draft + validation
// ------------------------------------------------------------------

export interface IdCardLike {
  id: string;
  card_type: string;
  label: string;
  holder_name: string | null;
  document_number: string | null;
  issuing_region: string | null;
  issue_date: IsoDate | null;
  expiry_date: IsoDate | null;
  front_photo_path: string | null;
  back_photo_path: string | null;
  notes: string | null;
  updated_at?: IsoTimestamp;
  created_at?: IsoTimestamp;
}

export interface IdCardDraftInput {
  label: string;
  cardType: IdCardType;
  holderName: string;
  documentNumber: string;
  issuingRegion: string;
  /** ISO date strings (`YYYY-MM-DD`) or "" when unset (matches CalendarDateField). */
  issueDate: string;
  expiryDate: string;
  notes: string;
}

/** Validated row fields (photo paths are attached by the form modal). */
export interface IdCardPayload {
  card_type: IdCardType;
  label: string;
  holder_name: string | null;
  document_number: string | null;
  issuing_region: string | null;
  issue_date: IsoDate | null;
  expiry_date: IsoDate | null;
  notes: string | null;
}

export type IdCardDraftResult =
  | { ok: true; payload: IdCardPayload }
  | { ok: false; error: string };

export function buildIdCardDraft(card: IdCardLike | null): IdCardDraftInput {
  if (!card) {
    return {
      label: "",
      cardType: "passport",
      holderName: "",
      documentNumber: "",
      issuingRegion: "",
      issueDate: "",
      expiryDate: "",
      notes: "",
    };
  }
  return {
    label: card.label,
    cardType: isIdCardType(card.card_type) ? card.card_type : "other",
    holderName: card.holder_name ?? "",
    documentNumber: card.document_number ?? "",
    issuingRegion: card.issuing_region ?? "",
    issueDate: card.issue_date ?? "",
    expiryDate: card.expiry_date ?? "",
    notes: card.notes ?? "",
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalDate(
  value: string,
  label: string,
): { ok: true; iso: IsoDate | null } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, iso: null };
  const parsed = parseIsoDateInput(trimmed);
  if (parsed.error || !parsed.value) {
    return { ok: false, error: `${label} must be a valid date (YYYY-MM-DD).` };
  }
  return { ok: true, iso: parsed.value };
}

export function validateIdCardDraft(draft: IdCardDraftInput): IdCardDraftResult {
  const label = draft.label.trim();
  if (label.length === 0) {
    return { ok: false, error: "Enter a label for this ID (e.g. My passport)." };
  }
  if (!isIdCardType(draft.cardType)) {
    return { ok: false, error: "Choose an ID type." };
  }

  const issue = parseOptionalDate(draft.issueDate, "Issue date");
  if (!issue.ok) return issue;
  const expiry = parseOptionalDate(draft.expiryDate, "Expiry date");
  if (!expiry.ok) return expiry;

  if (issue.iso && expiry.iso && expiry.iso < issue.iso) {
    return { ok: false, error: "Expiry date must be on or after the issue date." };
  }

  return {
    ok: true,
    payload: {
      card_type: draft.cardType,
      label,
      holder_name: blankToNull(draft.holderName),
      document_number: blankToNull(draft.documentNumber),
      issuing_region: blankToNull(draft.issuingRegion),
      issue_date: issue.iso,
      expiry_date: expiry.iso,
      notes: blankToNull(draft.notes),
    },
  };
}

/** Cards A→Z by label (case-insensitive), then id. */
export function sortIdCards<T extends Pick<IdCardLike, "id" | "label">>(cards: T[]): T[] {
  return [...cards].sort((a, b) => {
    const labelDiff = a.label.localeCompare(b.label, "en", { sensitivity: "base" });
    if (labelDiff !== 0) return labelDiff;
    return a.id.localeCompare(b.id);
  });
}


// ------------------------------------------------------------------
// Expiry countdown warnings (90-day window)
// ------------------------------------------------------------------

export type IdCardExpiryStatus = "none" | "expired" | "expiring" | "valid";

export interface IdCardExpiry {
  date: IsoDate | null;
  /** Days from today to the expiry date (negative when expired); null when unset. */
  daysLeft: number | null;
  status: IdCardExpiryStatus;
  isExpired: boolean;
  isExpiringSoon: boolean;
}

export function getIdCardExpiry(
  card: Pick<IdCardLike, "expiry_date">,
  todayIso: IsoDate,
): IdCardExpiry {
  const date = card.expiry_date ?? null;
  if (!date) {
    return { date: null, daysLeft: null, status: "none", isExpired: false, isExpiringSoon: false };
  }
  const daysLeft = diffDaysIso(todayIso, date);
  const status: IdCardExpiryStatus =
    daysLeft < 0 ? "expired" : daysLeft <= ID_EXPIRY_WARNING_DAYS ? "expiring" : "valid";
  return {
    date,
    daysLeft,
    status,
    isExpired: status === "expired",
    isExpiringSoon: status === "expired" || status === "expiring",
  };
}

/** "No expiry date" / "Expired 3 days ago" / "Expires today" / "Expires in 45 days" / "Expires Jan 5, 2027". */
export function getIdCardExpiryLabel(expiry: IdCardExpiry, todayIso: IsoDate): string {
  if (!expiry.date || expiry.daysLeft === null) return "No expiry date";
  const days = expiry.daysLeft;
  if (days < 0) {
    return days === -1 ? "Expired yesterday" : `Expired ${Math.abs(days)} days ago`;
  }
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  if (days <= ID_EXPIRY_WARNING_DAYS) return `Expires in ${days} days`;
  return `Expires ${formatShortDate(expiry.date, todayIso)}`;
}

export interface IdCardStatusBadge {
  label: string;
  tone: "error" | "warning";
}

/** Expired → error badge; ≤90 days → warning badge; otherwise null (no badge). */
export function getIdCardStatusBadge(expiry: IdCardExpiry): IdCardStatusBadge | null {
  if (expiry.status === "expired") return { label: "Expired", tone: "error" };
  if (expiry.status === "expiring") return { label: "Expiring soon", tone: "warning" };
  return null;
}

/** True when the card is expired or expires within the 90-day warning window. */
export function isIdCardExpiringSoon(
  card: Pick<IdCardLike, "expiry_date">,
  todayIso: IsoDate,
): boolean {
  return getIdCardExpiry(card, todayIso).isExpiringSoon;
}

/** Count of expired + expiring-soon cards (drives the More hub badge). */
export function countExpiringIdCards(
  cards: Pick<IdCardLike, "expiry_date">[],
  todayIso: IsoDate,
): number {
  return cards.filter((card) => isIdCardExpiringSoon(card, todayIso)).length;
}

export function getIdCardErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) {
      return `Could not save this ID card: ${message.trim()}`;
    }
  }
  return "Something went wrong while updating your ID cards. Please try again.";
}

