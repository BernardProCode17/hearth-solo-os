import { DOCUMENT_TYPE_LABELS } from "@/lib/regionalTypes";
import type {
  BillRecurrence,
  DocumentType,
  EnergyLevel,
  IsoDate,
  IsoTime,
  IsoTimestamp,
  TaskRecurrence,
} from "@/types/contracts";

/**
 * Pure rules for Quick Create (#3): context-aware action suggestion, ordering,
 * route-param resolution, input parsers, and per-action draft validation /
 * payload builders. Zero runtime dependencies so it can be executed with Node.
 */

export type QuickCreateActionKey =
  | "task"
  | "event"
  | "expense_bill"
  | "note"
  | "supply_document"
  | "purchase";

export type QuickActionPlanView = "tasks" | "calendar";
export type SupplyDocumentMode = "supply" | "document";

export const QUICK_ACTION_ORDER: QuickCreateActionKey[] = [
  "task",
  "event",
  "expense_bill",
  "note",
  "supply_document",
  "purchase",
];

export const DOCUMENT_TYPE_OPTIONS: DocumentType[] = Object.keys(
  DOCUMENT_TYPE_LABELS,
) as DocumentType[];

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim().toLowerCase();
  if (trimmed.length === 0) return "/";
  const withoutQuery = trimmed.split("?")[0] ?? "/";
  const withoutTrailing = withoutQuery.replace(/\/+$/, "");
  return withoutTrailing.length === 0 ? "/" : withoutTrailing;
}

/**
 * Suggested action for the active screen/tab:
 * Today / Plan (Tasks) → New Task; Plan (Calendar) → New Event;
 * Budget → New Expense/Bill; Notes → New Note;
 * Supplies / Vault → Add Supply/Document; More / other → New Task.
 */
export function getSuggestedQuickAction(
  pathname: string,
  planView: QuickActionPlanView = "tasks",
): QuickCreateActionKey {
  const route = normalizePathname(pathname);

  if (route === "/plan") return planView === "calendar" ? "event" : "task";
  if (route === "/budget") return "expense_bill";
  if (route === "/notes") return "note";
  if (route === "/supplies" || route === "/vault") return "supply_document";
  return "task";
}

/** Supply/Document sub-mode suggestion (Vault opens Document, everything else Supply). */
export function getSuggestedSupplyDocumentMode(pathname: string): SupplyDocumentMode {
  return normalizePathname(pathname) === "/vault" ? "document" : "supply";
}

/**
 * Today's blue + opens the full Quick Create menu (all categories to choose
 * from); every other route keeps the direct form for its suggested action.
 * v1.7.0: Budget's + opens the full grid too (Planned Purchase tile).
 */
export function shouldOpenQuickCreateMenu(pathname: string): boolean {
  const route = normalizePathname(pathname);
  return route === "/today" || route === "/budget";
}

// ------------------------------------------------------------------
// Screen context (v1.7.0, QA batch 2) — "For this screen" quick actions
// ------------------------------------------------------------------

export type QuickContextKey = "supplies" | "maintenance" | "lease" | "notes";

/**
 * Actions pinned under "For this screen" in the Quick Create sheet. Each one
 * redirects to the matching screen with `?add=<key>` so that screen's own
 * richer form modal opens (single source of truth per screen).
 */
export type QuickContextActionKey =
  | "supply_item"
  | "purchase_list"
  | "purchase_item"
  | "maintenance_request"
  | "lease"
  | "lease_log"
  | "notebook"
  | "note";

export interface QuickContextAction {
  key: QuickContextActionKey;
  label: string;
  description: string;
  /** Screen to redirect to with an `add` param (null → inline quick-create form). */
  pathname: string | null;
  add: string | null;
  /** Optional section/tab param for the destination screen. */
  tab: string | null;
  /** Inline Quick Create form for actions handled inside the sheet. */
  action: QuickCreateActionKey | null;
}

export function getQuickContextKey(pathname: string): QuickContextKey | null {
  const route = normalizePathname(pathname);
  if (route === "/supplies") return "supplies";
  if (route === "/maintenance") return "maintenance";
  if (route === "/lease") return "lease";
  if (route === "/notes") return "notes";
  return null;
}

export function getQuickContextLabel(context: QuickContextKey): string {
  switch (context) {
    case "supplies":
      return "Supplies";
    case "maintenance":
      return "Maintenance";
    case "lease":
      return "Lease & Condition Log";
    case "notes":
      return "Notes";
  }
}

/** Ordered "For this screen" actions for a context (empty when null). */
export function getContextQuickActions(context: QuickContextKey | null): QuickContextAction[] {
  if (!context) return [];
  switch (context) {
    case "supplies":
      return [
        {
          key: "supply_item",
          label: "Inventory item",
          description: "Add an item you own",
          pathname: "/supplies",
          add: "inventory",
          tab: "inventory",
          action: null,
        },
        {
          key: "purchase_list",
          label: "Purchase list",
          description: "Create a list",
          pathname: "/supplies",
          add: "list",
          tab: "purchase_list",
          action: null,
        },
        {
          key: "purchase_item",
          label: "Purchase item",
          description: "Add to a list",
          pathname: "/supplies",
          add: "item",
          tab: "purchase_list",
          action: null,
        },
      ];
    case "maintenance":
      return [
        {
          key: "maintenance_request",
          label: "Maintenance request",
          description: "Log a repair or issue",
          pathname: "/maintenance",
          add: "request",
          tab: null,
          action: null,
        },
      ];
    case "lease":
      return [
        {
          key: "lease",
          label: "New lease",
          description: "Add a lease & condition log",
          pathname: "/lease",
          add: "lease",
          tab: null,
          action: null,
        },
        {
          key: "lease_log",
          label: "Log entry",
          description: "Add a condition note",
          pathname: "/lease",
          add: "log",
          tab: null,
          action: null,
        },
      ];
    case "notes":
      return [
        {
          key: "note",
          label: "Quick note",
          description: "Write a note right here",
          pathname: null,
          add: null,
          tab: null,
          action: "note",
        },
        {
          key: "notebook",
          label: "New notebook",
          description: "Group related notes",
          pathname: "/notes",
          add: "notebook",
          tab: null,
          action: null,
        },
      ];
  }
}

/** Validate the `ctx` route param of `/quick-create`. */
export function resolveQuickContextParam(value: string | null | undefined): QuickContextKey | null {
  const normalized = (value ?? "").trim().toLowerCase();
  if (
    normalized === "supplies" ||
    normalized === "maintenance" ||
    normalized === "lease" ||
    normalized === "notes"
  ) {
    return normalized;
  }
  return null;
}

/**
 * Primary "For this screen" action highlighted in the Quick Create sheet
 * (v1.7.1): Maintenance → Maintenance request, Lease → New lease, Notes →
 * Quick note. Supplies returns null because its FAB opens the locked New
 * Supply form directly.
 */
export function getContextPrimaryAction(context: QuickContextKey | null): QuickContextAction | null {
  if (!context || context === "supplies") return null;
  return getContextQuickActions(context)[0] ?? null;
}

/** Route params for `/quick-create` derived from the current path + Plan subview. */
export function buildQuickCreateParams(
  pathname: string,
  planView: QuickActionPlanView = "tasks",
): { suggest: QuickCreateActionKey; mode: SupplyDocumentMode; ctx: string } {
  return {
    suggest: getSuggestedQuickAction(pathname, planView),
    mode: getSuggestedSupplyDocumentMode(pathname),
    ctx: getQuickContextKey(pathname) ?? "",
  };
}

export type QuickCreateTargetParams = {
  suggest: QuickCreateActionKey;
  mode: SupplyDocumentMode;
  /** Screen context key (v1.7.0) — "" when the screen has no context actions. */
  ctx: string;
  /**
   * Form to open immediately (page-level add buttons skip the action list).
   * `null` = open the action list (v1.7.1: Maintenance / Lease / Notes show
   * their "For this screen" block first instead of auto-opening a Task form).
   */
  action: QuickCreateActionKey | null;
  /**
   * v1.6.1: when set, the Supply/Document form is locked to this mode. Vault
   * (`/vault`) is documents-only; Supplies (`/supplies`, v1.7.1) is
   * supplies-only. `null` = no lock.
   */
  lock: SupplyDocumentMode | null;
};

/** Sheet title when the Supply/Document form is locked to one mode. */
export function getLockedQuickCreateTitle(mode: SupplyDocumentMode): string {
  return mode === "document" ? "New Document" : "New Supply";
}

/**
 * Route params for page-level add buttons (tab `+`, screen FABs, header `+`):
 * - Vault locks the Supply/Document form to Document mode; Supplies locks it
 *   to Supply mode (v1.7.1 — no document creation from Supplies).
 * - Screens with a primary "For this screen" action (Maintenance, Lease,
 *   Notes) open the action list with `action: null` so the sheet highlights
 *   the screen's own action instead of auto-opening a Task form.
 * - Other routes open the suggested create form directly via `action`.
 */
export function buildQuickCreateTargetParams(
  pathname: string,
  planView: QuickActionPlanView = "tasks",
): QuickCreateTargetParams {
  const base = buildQuickCreateParams(pathname, planView);
  const route = normalizePathname(pathname);
  const lock: SupplyDocumentMode | null =
    route === "/vault" ? "document" : route === "/supplies" ? "supply" : null;
  const primary = getContextPrimaryAction(getQuickContextKey(pathname));
  return {
    ...base,
    action: primary ? null : base.suggest,
    lock,
  };
}

/** Suggested action pinned first; all 5 actions remain in the list in standard order. */
export function getOrderedQuickActions(suggested: QuickCreateActionKey): QuickCreateActionKey[] {
  return [suggested, ...QUICK_ACTION_ORDER.filter((key) => key !== suggested)];
}

export function isQuickCreateActionKey(value: string): value is QuickCreateActionKey {
  return (QUICK_ACTION_ORDER as string[]).includes(value);
}

export function resolveQuickActionParam(value: string | null | undefined): QuickCreateActionKey {
  if (!value) return "task";
  const normalized = value.trim().toLowerCase();
  return isQuickCreateActionKey(normalized) ? normalized : "task";
}

/** Resolve an `action` route param; null means "show the action list". */
export function resolveOptionalQuickActionParam(
  value: string | null | undefined,
): QuickCreateActionKey | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return isQuickCreateActionKey(normalized) ? normalized : null;
}

export function resolveSupplyDocumentModeParam(
  value: string | null | undefined,
): SupplyDocumentMode {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "document" ? "document" : "supply";
}

/**
 * Resolve the optional `lock` route param (Vault → "document"). Returns null
 * when the form is not locked to a single mode.
 */
export function resolveLockedSupplyDocumentModeParam(
  value: string | null | undefined,
): SupplyDocumentMode | null {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "document" || normalized === "supply") return normalized;
  return null;
}

export type ParseResult<T> =
  | { value: T; error: null }
  | { value: null; error: string };

export type DraftResult<T> = { ok: true; payload: T } | { ok: false; error: string };

// ============================================================
// Input parsers
// ============================================================

/** Parse a `YYYY-MM-DD` date and verify it is a real calendar date. */
export function parseIsoDateInput(input: string): ParseResult<IsoDate> {
  const trimmed = input.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const yearPart = match?.[1];
  const monthPart = match?.[2];
  const dayPart = match?.[3];
  if (!yearPart || !monthPart || !dayPart) {
    return { value: null, error: "Enter a date as YYYY-MM-DD." };
  }

  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const date = new Date(year, month - 1, day);
  if (
    !Number.isFinite(year) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return { value: null, error: "Enter a valid date as YYYY-MM-DD." };
  }

  return { value: trimmed, error: null };
}

/** Parse a 24-hour time (`H:MM` / `HH:MM`) and normalize to `HH:MM`. */
export function parseTimeInput(input: string): ParseResult<IsoTime> {
  const trimmed = input.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  const hoursPart = match?.[1];
  const minutesPart = match?.[2];
  if (!hoursPart || !minutesPart) {
    return { value: null, error: "Enter a time as HH:MM (24-hour)." };
  }
  return { value: `${hoursPart.padStart(2, "0")}:${minutesPart}`, error: null };
}

/** Parse an amount input (strips `$`, commas, spaces); must be finite and ≥ 0. */
export function parseCurrencyInput(input: string): ParseResult<number> {
  const cleaned = input.trim().replace(/[$,\s]/g, "");
  if (cleaned.length === 0) {
    return { value: null, error: "Enter an amount." };
  }
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return { value: null, error: "Enter an amount like 12.50." };
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) {
    return { value: null, error: "Enter an amount of 0 or more." };
  }
  return { value: Math.round(value * 100) / 100, error: null };
}

/** Parse a non-negative decimal input (quantities / thresholds). */
export function parseDecimalInput(input: string, label: string): ParseResult<number> {
  const cleaned = input.trim().replace(/,/g, "");
  if (cleaned.length === 0) {
    return { value: null, error: `Enter ${label.toLowerCase()}.` };
  }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return { value: null, error: `${label} must be a number of 0 or more.` };
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) {
    return { value: null, error: `${label} must be a number of 0 or more.` };
  }
  return { value: Math.round(value * 100) / 100, error: null };
}

/** Parse an integer input clamped to `min..max`. */
export function parseWholeNumberInput(
  input: string,
  min: number,
  max: number,
  label: string,
): ParseResult<number> {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: `${label} must be a whole number.` };
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < min || value > max) {
    return { value: null, error: `${label} must be between ${min} and ${max}.` };
  }
  return { value, error: null };
}

/** Combine a local date + optional 24h time into an ISO timestamp (local timezone). */
export function combineLocalDateTime(dateIso: IsoDate, timeText: IsoTime | null): IsoTimestamp {
  const dateResult = parseIsoDateInput(dateIso);
  if (dateResult.value === null) throw new Error(dateResult.error);

  const [yearPart, monthPart, dayPart] = dateResult.value.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);

  let hours = 0;
  let minutes = 0;
  if (timeText) {
    const timeResult = parseTimeInput(timeText);
    if (timeResult.value === null) throw new Error(timeResult.error);
    const [hoursPart, minutesPart] = timeResult.value.split(":");
    hours = Number(hoursPart);
    minutes = Number(minutesPart);
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0).toISOString();
}

/** Temporary storage path for metadata-only documents until the [C9] Storage upload. */
export function buildPendingDocumentPath(now: number = Date.now()): string {
  return `pending/${now}`;
}

// ============================================================
// Draft validation + payload builders (all 5 creation paths)
// ============================================================

export interface QuickTaskDraft {
  title: string;
  notes: string;
  energyLevel: EnergyLevel;
  recurrence: TaskRecurrence;
  dueDate: string;
}

export interface QuickTaskPayload {
  title: string;
  notes: string | null;
  energy_level: EnergyLevel;
  recurrence: TaskRecurrence;
  due_date: IsoDate | null;
}

export function validateTaskDraft(draft: QuickTaskDraft): DraftResult<QuickTaskPayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Task title is required." };

  const dueDateText = draft.dueDate.trim();
  let dueDate: IsoDate | null = null;
  if (dueDateText.length > 0) {
    const parsed = parseIsoDateInput(dueDateText);
    if (parsed.value === null) return { ok: false, error: parsed.error };
    dueDate = parsed.value;
  }

  return {
    ok: true,
    payload: {
      title,
      notes: draft.notes.trim().length > 0 ? draft.notes.trim() : null,
      energy_level: draft.energyLevel,
      recurrence: draft.recurrence,
      due_date: dueDate,
    },
  };
}

export interface QuickEventDraft {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  notes: string;
}

export interface QuickEventPayload {
  title: string;
  starts_at: IsoTimestamp;
  ends_at: IsoTimestamp | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
}

export function validateEventDraft(draft: QuickEventDraft): DraftResult<QuickEventPayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Event title is required." };

  const dateResult = parseIsoDateInput(draft.date);
  if (dateResult.value === null) return { ok: false, error: dateResult.error };
  const dateIso = dateResult.value;

  let startsAt: IsoTimestamp;
  let endsAt: IsoTimestamp | null = null;

  if (draft.allDay) {
    startsAt = combineLocalDateTime(dateIso, null);
  } else {
    const startText = draft.startTime.trim();
    if (startText.length === 0) {
      return { ok: false, error: "Enter a start time or mark All day." };
    }
    const startResult = parseTimeInput(startText);
    if (startResult.value === null) return { ok: false, error: startResult.error };
    startsAt = combineLocalDateTime(dateIso, startResult.value);

    const endText = draft.endTime.trim();
    if (endText.length > 0) {
      const endResult = parseTimeInput(endText);
      if (endResult.value === null) return { ok: false, error: endResult.error };
      endsAt = combineLocalDateTime(dateIso, endResult.value);
      if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
        return { ok: false, error: "End time must be at or after the start time." };
      }
    }
  }

  return {
    ok: true,
    payload: {
      title,
      starts_at: startsAt,
      ends_at: endsAt,
      all_day: draft.allDay,
      location: draft.location.trim().length > 0 ? draft.location.trim() : null,
      notes: draft.notes.trim().length > 0 ? draft.notes.trim() : null,
    },
  };
}

export interface QuickExpenseDraft {
  title: string;
  amount: string;
  category: string;
  date: string;
  note: string;
}

export interface QuickExpensePayload {
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: string | null;
}

export function validateExpenseDraft(
  draft: QuickExpenseDraft,
  todayIso: IsoDate,
): DraftResult<QuickExpensePayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Expense title is required." };

  const amountResult = parseCurrencyInput(draft.amount);
  if (amountResult.value === null) return { ok: false, error: amountResult.error };

  let spentOn: IsoDate = todayIso;
  const dateText = draft.date.trim();
  if (dateText.length > 0) {
    const dateResult = parseIsoDateInput(dateText);
    if (dateResult.value === null) return { ok: false, error: dateResult.error };
    spentOn = dateResult.value;
  }

  return {
    ok: true,
    payload: {
      title,
      amount: amountResult.value,
      category: draft.category.trim().length > 0 ? draft.category.trim() : null,
      spent_on: spentOn,
      note: draft.note.trim().length > 0 ? draft.note.trim() : null,
    },
  };
}

export interface QuickBillDraft {
  name: string;
  amount: string;
  dueDay: string;
  category: string;
  recurrence: BillRecurrence;
  notes: string;
}

export interface QuickBillPayload {
  name: string;
  amount: number;
  due_day: number | null;
  category: string | null;
  recurrence: BillRecurrence;
  notes: string | null;
}

export function validateBillDraft(draft: QuickBillDraft): DraftResult<QuickBillPayload> {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Bill name is required." };

  const amountResult = parseCurrencyInput(draft.amount);
  if (amountResult.value === null) return { ok: false, error: amountResult.error };

  const dueDayText = draft.dueDay.trim();
  let dueDay: number | null = null;
  if (dueDayText.length > 0) {
    const dueResult = parseWholeNumberInput(dueDayText, 1, 31, "Due day");
    if (dueResult.value === null) return { ok: false, error: dueResult.error };
    dueDay = dueResult.value;
  }

  return {
    ok: true,
    payload: {
      name,
      amount: amountResult.value,
      due_day: dueDay,
      category: draft.category.trim().length > 0 ? draft.category.trim() : null,
      recurrence: draft.recurrence,
      notes: draft.notes.trim().length > 0 ? draft.notes.trim() : null,
    },
  };
}

export interface QuickNoteDraft {
  title: string;
  body: string;
  pinned: boolean;
}

export interface QuickNotePayload {
  title: string;
  body: string;
  pinned: boolean;
}

export function validateNoteDraft(draft: QuickNoteDraft): DraftResult<QuickNotePayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Note title is required." };
  return { ok: true, payload: { title, body: draft.body, pinned: draft.pinned } };
}

export interface QuickSupplyDraft {
  name: string;
  category: string;
  quantity: string;
  unit: string;
  restockThreshold: string;
}

export interface QuickSupplyPayload {
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  restock_threshold: number;
}

export function validateSupplyDraft(draft: QuickSupplyDraft): DraftResult<QuickSupplyPayload> {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Supply name is required." };

  const quantityResult = parseDecimalInput(draft.quantity, "Quantity");
  if (quantityResult.value === null) return { ok: false, error: quantityResult.error };

  const thresholdResult = parseDecimalInput(draft.restockThreshold, "Restock threshold");
  if (thresholdResult.value === null) return { ok: false, error: thresholdResult.error };

  return {
    ok: true,
    payload: {
      name,
      category: draft.category.trim().length > 0 ? draft.category.trim() : null,
      quantity: quantityResult.value,
      unit: draft.unit.trim().length > 0 ? draft.unit.trim() : null,
      restock_threshold: thresholdResult.value,
    },
  };
}

export interface QuickDocumentDraft {
  title: string;
  docType: DocumentType;
  notes: string;
}

export interface QuickDocumentPayload {
  title: string;
  doc_type: DocumentType;
  storage_path: string;
  notes: string | null;
}

export function validateDocumentDraft(
  draft: QuickDocumentDraft,
  pendingPath: string,
): DraftResult<QuickDocumentPayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Document title is required." };
  if (pendingPath.trim().length === 0) {
    return { ok: false, error: "Document storage path is missing." };
  }
  return {
    ok: true,
    payload: {
      title,
      doc_type: draft.docType,
      storage_path: pendingPath,
      notes: draft.notes.trim().length > 0 ? draft.notes.trim() : null,
    },
  };
}
