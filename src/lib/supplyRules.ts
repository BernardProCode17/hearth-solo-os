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
