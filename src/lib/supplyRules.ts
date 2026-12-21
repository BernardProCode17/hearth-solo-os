import {
  isoDateToNoonTimestamp,
  timestampToIsoDate,
} from "@/lib/calendarPickerRules";
import { parseCurrencyInput, parseDecimalInput, parseIsoDateInput } from "@/lib/quickCreateRules";
import type { IsoTimestamp } from "@/types/contracts";

/**
 * Pure supply rules for Supplies (#4): low-stock status, tap-to-restock /
 * consume transitions, sorting, counts, and labels. Zero runtime dependencies
 * (type-only imports) so the logic can be executed directly with Node.
 */

export type SupplyStatus = "out" | "low" | "ok";

export interface SupplyLike {
  id: string;
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  restock_threshold: number;
  last_restocked_at: IsoTimestamp | null;
}

export type SupplyStatusInput = Pick<SupplyLike, "quantity" | "restock_threshold">;

export interface RestockUpdate {
  quantity: number;
  last_restocked_at: IsoTimestamp;
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const STATUS_ORDER: Record<SupplyStatus, number> = { out: 0, low: 1, ok: 2 };

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Round a supply quantity to 2 decimals (cents-safe). */
export function roundQuantity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

/** Out at 0 or less; low at or below the restock threshold; otherwise ok. */
export function getSupplyStatus(item: SupplyStatusInput): SupplyStatus {
  if (item.quantity <= 0) return "out";
  if (item.quantity <= item.restock_threshold) return "low";
  return "ok";
}

export function isLowStock(item: SupplyStatusInput): boolean {
  return getSupplyStatus(item) !== "ok";
}

/** Tap-to-restock: +1 unit and stamp `last_restocked_at`. */
export function getRestockUpdate(
  item: Pick<SupplyLike, "quantity">,
  now: Date = new Date(),
): RestockUpdate {
  return {
    quantity: roundQuantity(item.quantity + 1),
    last_restocked_at: now.toISOString(),
  };
}

/** Consume one unit, clamped at 0. */
export function getConsumeUpdate(item: Pick<SupplyLike, "quantity">): { quantity: number } {
  return { quantity: roundQuantity(Math.max(0, item.quantity - 1)) };
}

const compareNames = (a: SupplyLike, b: SupplyLike): number => {
  const nameDiff = a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  if (nameDiff !== 0) return nameDiff;
  return a.id.localeCompare(b.id);
};

/** Supplies sorted: out first, then low, then ok; alphabetical within a group. */
export function sortConsumablesForSupplies<T extends SupplyLike>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const statusDiff = STATUS_ORDER[getSupplyStatus(a)] - STATUS_ORDER[getSupplyStatus(b)];
    if (statusDiff !== 0) return statusDiff;
    return compareNames(a, b);
  });
}

/** Count of supplies that are out or low (need restocking). */
export function countLowStock(items: SupplyStatusInput[]): number {
  return items.filter(isLowStock).length;
}

/** Compact quantity label: 2 → "2", 1.5 → "1.5", 2.005 → "2.01". */
export function formatQuantity(quantity: number): string {
  return String(roundQuantity(quantity));
}

function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatShortDate(isoDate: string, referenceIso: string): string {
  const [yearPart, monthPart, dayPart] = isoDate.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const monthLabel = MONTHS_SHORT[month - 1] ?? "";
  const referenceYear = Number(referenceIso.split("-")[0]);
  const label = `${monthLabel} ${day}`;
  return year !== referenceYear ? `${label}, ${year}` : label;
}

/** "Never restocked" / "Restocked today" / "Restocked Dec 18" (+ year when different). */
export function getLastRestockedLabel(
  lastRestockedAt: IsoTimestamp | null,
  todayIso: string,
): string {
  if (!lastRestockedAt) return "Never restocked";
  const parsed = new Date(lastRestockedAt);
  if (Number.isNaN(parsed.getTime())) return "Never restocked";

  const localDate = toLocalIsoDate(parsed);
  if (localDate === todayIso) return "Restocked today";
  return `Restocked ${formatShortDate(localDate, todayIso)}`;
}

// ------------------------------------------------------------------
// Inventory item form (Supplies → Inventory, v1.2.1)
// ------------------------------------------------------------------

/** Category chips for inventory items; values mirror the Purchases sync labels. */
export const SUPPLY_CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "None" },
  { value: "Grocery", label: "Grocery" },
  { value: "Household", label: "Household" },
  { value: "Personal", label: "Personal" },
  { value: "Other", label: "Other" },
];

/** Category chips plus the item's current custom category (when not in the base list). */
export function getSupplyCategoryOptions(
  currentCategory: string | null | undefined,
): { value: string; label: string }[] {
  const normalized = (currentCategory ?? "").trim();
  if (normalized.length === 0) return SUPPLY_CATEGORY_OPTIONS;
  const exists = SUPPLY_CATEGORY_OPTIONS.some(
    (option) => option.value.toLowerCase() === normalized.toLowerCase(),
  );
  return exists
    ? SUPPLY_CATEGORY_OPTIONS
    : [...SUPPLY_CATEGORY_OPTIONS, { value: normalized, label: normalized }];
}

export interface SupplyItemDraftInput {
  name: string;
  category: string;
  quantity: string;
  unit: string;
  /** Low-stock alert on = `restock_threshold` applies; off stores threshold 0. */
  lowStock: boolean;
  restockThreshold: string;
  lastPrice: string;
  /** Optional last-bought date (ISO date, "" = none). */
  lastBoughtDate: string;
}

export interface SupplyItemPayload {
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  restock_threshold: number;
  last_price: number | null;
  last_restocked_at: IsoTimestamp | null;
}

export type SupplyItemValidationResult =
  | { ok: true; payload: SupplyItemPayload }
  | { ok: false; error: string };

export function buildNewSupplyItemDraft(): SupplyItemDraftInput {
  return {
    name: "",
    category: "",
    quantity: "1",
    unit: "",
    lowStock: true,
    restockThreshold: "1",
    lastPrice: "",
    lastBoughtDate: "",
  };
}

/** Prefill the Add/Edit inventory item draft from an existing supply row. */
export function buildSupplyItemDraft(
  item:
    | (SupplyLike & {
        unit?: string | null;
        last_price?: number | null;
      })
    | null,
): SupplyItemDraftInput {
  if (!item) return buildNewSupplyItemDraft();
  const lowStock = item.restock_threshold > 0;
  return {
    name: item.name,
    category: item.category ?? "",
    quantity: String(item.quantity),
    unit: item.unit ?? "",
    lowStock,
    restockThreshold: lowStock ? String(item.restock_threshold) : "1",
    lastPrice: item.last_price != null ? String(item.last_price) : "",
    lastBoughtDate: timestampToIsoDate(item.last_restocked_at),
  };
}

export function validateSupplyItemDraft(
  draft: SupplyItemDraftInput,
): SupplyItemValidationResult {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Supply name is required." };

  const quantityResult = parseDecimalInput(draft.quantity, "Quantity");
  if (quantityResult.error !== null || quantityResult.value === null) {
    return { ok: false, error: quantityResult.error ?? "Enter a quantity of 0 or more." };
  }

  let restockThreshold = 0;
  if (draft.lowStock) {
    const thresholdResult = parseDecimalInput(draft.restockThreshold, "Restock threshold");
    if (thresholdResult.error !== null || thresholdResult.value === null) {
      return {
        ok: false,
        error: thresholdResult.error ?? "Enter a restock threshold of 0 or more.",
      };
    }
    restockThreshold = thresholdResult.value;
  }

  let lastPrice: number | null = null;
  if (draft.lastPrice.trim().length > 0) {
    const priceResult = parseCurrencyInput(draft.lastPrice);
    if (priceResult.error !== null || priceResult.value === null) {
      return { ok: false, error: priceResult.error ?? "Enter a last-bought price of 0 or more." };
    }
    lastPrice = priceResult.value;
  }

  let lastRestockedAt: IsoTimestamp | null = null;
  if (draft.lastBoughtDate.trim().length > 0) {
    const dateResult = parseIsoDateInput(draft.lastBoughtDate);
    if (dateResult.error !== null || dateResult.value === null) {
      return { ok: false, error: dateResult.error ?? "Enter a date as YYYY-MM-DD." };
    }
    lastRestockedAt = isoDateToNoonTimestamp(dateResult.value);
  }

  return {
    ok: true,
    payload: {
      name,
      category: draft.category.trim().length > 0 ? draft.category.trim() : null,
      quantity: quantityResult.value,
      unit: draft.unit.trim().length > 0 ? draft.unit.trim() : null,
      restock_threshold: restockThreshold,
      last_price: lastPrice,
      last_restocked_at: lastRestockedAt,
    },
  };
}
