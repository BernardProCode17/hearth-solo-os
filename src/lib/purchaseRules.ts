import { parseIsoDateInput } from "@/lib/quickCreateRules";
import { getEffectiveTaxInfo, type TaxSettings } from "@/lib/taxPresets";
import { formatShortDate, getLocalTodayIso, toLocalIsoDate } from "@/lib/taskRules";
import type {
  IsoDate,
  IsoTimestamp,
  PurchaseItemCategory,
  PurchaseItemRow,
  PurchaseItemStatus,
  PurchaseListType,
} from "@/types/contracts";

/**
 * Pure rules for the Buying / Purchase List (v1.1): categories, draft
 * validation, tax-aware totals (honoring `tax_exempt` + `tax_inclusive` +
 * custom rate overrides), filtering/sorting, and the Expenses handoff payload.
 */

export const PURCHASE_CATEGORY_OPTIONS: { value: PurchaseItemCategory; label: string }[] = [
  { value: "grocery", label: "Grocery" },
  { value: "household", label: "Household" },
  { value: "personal", label: "Personal" },
  { value: "other", label: "Other" },
];

export const PURCHASE_CATEGORIES: PurchaseItemCategory[] = PURCHASE_CATEGORY_OPTIONS.map(
  (option) => option.value,
);

export type PurchaseCategoryFilter = "all" | PurchaseItemCategory;

export const PURCHASE_CATEGORY_FILTER_OPTIONS: { value: PurchaseCategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...PURCHASE_CATEGORY_OPTIONS,
];

export function isPurchaseCategory(value: unknown): value is PurchaseItemCategory {
  return typeof value === "string" && (PURCHASE_CATEGORIES as string[]).includes(value);
}

export function getPurchaseCategoryLabel(category: PurchaseItemCategory): string {
  return PURCHASE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category;
}

// v1.6.1 (QA batch 1): tax-exempt is no longer chosen in the purchase form —
// new items are taxable by default and existing rows keep whatever `tax_exempt`
// flag they already have (handled in the calculation helpers below).

// ------------------------------------------------------------------
// Purchase Lists (migration 012_v121_polish.sql)
// ------------------------------------------------------------------

export const PURCHASE_LIST_TYPE_OPTIONS: { value: PurchaseListType; label: string }[] = [
  { value: "grocery", label: "Grocery" },
  { value: "household", label: "Household" },
  { value: "personal", label: "Personal" },
  { value: "large_items", label: "Large items" },
  { value: "other", label: "Other" },
];

export function isPurchaseListType(value: unknown): value is PurchaseListType {
  return (
    typeof value === "string" &&
    PURCHASE_LIST_TYPE_OPTIONS.some((option) => option.value === value)
  );
}

export function getPurchaseListTypeLabel(listType: PurchaseListType | string): string {
  return (
    PURCHASE_LIST_TYPE_OPTIONS.find((option) => option.value === listType)?.label ?? "Other"
  );
}

/**
 * Category an item DEFAULTS to when added inside a list of this type. The
 * user can still pick any other category in the form.
 */
export function getDefaultCategoryForListType(listType: PurchaseListType): PurchaseItemCategory {
  if (listType === "grocery") return "grocery";
  if (listType === "household") return "household";
  if (listType === "personal") return "personal";
  return "other";
}

/** Default list type when a new list is typed inline from a purchase item's category. */
export function getDefaultListTypeForCategory(category: PurchaseItemCategory): PurchaseListType {
  if (category === "grocery") return "grocery";
  if (category === "household") return "household";
  if (category === "personal") return "personal";
  return "other";
}

export interface PurchaseListDraftInput {
  name: string;
  listType: PurchaseListType;
  notes: string;
}

export interface PurchaseListPayload {
  name: string;
  list_type: PurchaseListType;
  notes: string | null;
}

export type PurchaseListValidationResult =
  | { ok: true; payload: PurchaseListPayload }
  | { ok: false; error: string };

export function validatePurchaseListDraft(
  draft: PurchaseListDraftInput,
): PurchaseListValidationResult {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Enter a list name." };
  if (!isPurchaseListType(draft.listType)) return { ok: false, error: "Choose a list type." };
  return {
    ok: true,
    payload: {
      name,
      list_type: draft.listType,
      notes: trimmedOrNull(draft.notes),
    },
  };
}

export interface PurchaseDraftInput {
  name: string;
  category: PurchaseItemCategory;
  quantity: string;
  unit: string;
  storeLocation: string;
  estimatedPrice: string;
  notes: string;
  linkedSupplyId: string | null;
  /** Optional target / purchase date (ISO date, "" = none). */
  plannedDate: string;
  /** Existing Purchase List chosen from the dropdown-style chips (null = none). */
  listId: string | null;
  /** Optional new list name typed inline (creates/attaches a list when non-empty). */
  newListName: string;
  /**
   * v1.7.1: UI-only "Also create a Supply" toggle (create mode only). Not part
   * of the payload — the caller turns it into a consumable + linked_supply_id.
   */
  createSupply?: boolean;
}

export interface PurchasePayload {
  name: string;
  category: PurchaseItemCategory;
  quantity: number;
  unit: string | null;
  store_location: string | null;
  estimated_price: number | null;
  /**
   * Optional: the form never sets it. New rows insert `false` (taxable); edits
   * omit it so an existing row's stored flag is preserved.
   */
  tax_exempt?: boolean;
  notes: string | null;
  linked_supply_id: string | null;
  planned_date: IsoDate | null;
  list_id: string | null;
  list_name: string | null;
}

export type PurchaseValidationResult =
  | { ok: true; payload: PurchasePayload }
  | { ok: false; error: string };

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Validate the Add / Edit purchase draft (per-unit estimated price, optional fields). */
export function validatePurchaseDraft(draft: PurchaseDraftInput): PurchaseValidationResult {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Item name is required." };
  if (!isPurchaseCategory(draft.category)) return { ok: false, error: "Choose a valid category." };

  const quantityRaw = draft.quantity.trim().replace(/,/g, "");
  const quantity = Number(quantityRaw);
  if (quantityRaw.length === 0 || !Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: "Quantity must be a number greater than 0." };
  }

  let estimatedPrice: number | null = null;
  const priceRaw = draft.estimatedPrice.trim();
  if (priceRaw.length > 0) {
    const cleaned = priceRaw.replace(/[$,\s]/g, "");
    if (!/^\d+(\.\d+)?$/.test(cleaned)) {
      return { ok: false, error: "Enter an estimated price like 4.99, or leave it blank." };
    }
    const price = Number(cleaned);
    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, error: "Estimated price must be 0 or more." };
    }
    estimatedPrice = roundMoney(price);
  }

  let plannedDate: IsoDate | null = null;
  if (draft.plannedDate.trim().length > 0) {
    const dateResult = parseIsoDateInput(draft.plannedDate);
    if (dateResult.error !== null || dateResult.value === null) {
      return { ok: false, error: dateResult.error ?? "Enter a date as YYYY-MM-DD." };
    }
    plannedDate = dateResult.value;
  }

  return {
    ok: true,
    payload: {
      name,
      category: draft.category,
      quantity: roundMoney(quantity),
      unit: trimmedOrNull(draft.unit),
      store_location: trimmedOrNull(draft.storeLocation),
      estimated_price: estimatedPrice,
      notes: trimmedOrNull(draft.notes),
      linked_supply_id: draft.linkedSupplyId,
      planned_date: plannedDate,
      list_id: draft.listId,
      list_name: trimmedOrNull(draft.newListName),
    },
  };
}

export interface BoughtDraftInput {
  /** Final per-unit price paid (blank falls back to the estimated price). */
  actualPrice: string;
  quantity: string;
  logExpense: boolean;
  /**
   * v1.6.1 (QA batch 1): explicit opt-in — Supplies is only restocked/created
   * when this is `true` (the Mark bought sheet toggle, default OFF).
   */
  addToSupplies?: boolean;
  /**
   * Supply to sync to when `addToSupplies` is true. `null` = automatic: match an
   * existing supply by name or create a new one.
   */
  supplyId: string | null;
}

export interface BoughtPayload {
  actual_price: number;
  quantity: number;
  log_expense: boolean;
  add_to_supplies: boolean;
  supply_id: string | null;
}

export type BoughtValidationResult =
  | { ok: true; payload: BoughtPayload }
  | { ok: false; error: string };

/** Validate the Mark bought confirm sheet draft against the planned item. */
export function validateBoughtDraft(
  draft: BoughtDraftInput,
  item: Pick<PurchaseItemRow, "estimated_price" | "quantity">,
): BoughtValidationResult {
  const quantityRaw = draft.quantity.trim().replace(/,/g, "");
  const quantity = Number(quantityRaw);
  if (quantityRaw.length === 0 || !Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: "Quantity must be a number greater than 0." };
  }

  let actualPrice = item.estimated_price ?? 0;
  const priceRaw = draft.actualPrice.trim();
  if (priceRaw.length > 0) {
    const cleaned = priceRaw.replace(/[$,\s]/g, "");
    if (!/^\d+(\.\d+)?$/.test(cleaned)) {
      return { ok: false, error: "Enter the actual price like 4.99." };
    }
    const price = Number(cleaned);
    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, error: "Actual price must be 0 or more." };
    }
    actualPrice = roundMoney(price);
  }

  return {
    ok: true,
    payload: {
      actual_price: roundMoney(actualPrice),
      quantity: roundMoney(quantity),
      log_expense: draft.logExpense,
      add_to_supplies: draft.addToSupplies === true,
      supply_id: draft.supplyId,
    },
  };
}

interface LineTotalsCents {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

function calculateLineTotalsCents(
  unitPrice: number,
  quantity: number,
  taxExempt: boolean,
  taxSettings: TaxSettings,
): LineTotalsCents {
  const info = getEffectiveTaxInfo(taxSettings);
  const grossCents = Math.round(unitPrice * quantity * 100);

  if (taxExempt || info.rate <= 0) {
    return { subtotalCents: grossCents, taxCents: 0, totalCents: grossCents };
  }
  if (info.taxInclusive) {
    // Shelf price already includes tax: extract the tax portion.
    const netCents = Math.round(grossCents / (1 + info.rate));
    return { subtotalCents: netCents, taxCents: grossCents - netCents, totalCents: grossCents };
  }
  const taxCents = Math.round(grossCents * info.rate);
  return { subtotalCents: grossCents, taxCents, totalCents: grossCents + taxCents };
}

export interface PurchaseLineTotals {
  subtotal: number;
  tax: number;
  total: number;
}

/** Single-line totals (unit price × quantity) honoring tax-exempt/inclusive settings. */
export function calculatePurchaseLineTotals(
  unitPrice: number,
  quantity: number,
  taxExempt: boolean,
  taxSettings: TaxSettings,
): PurchaseLineTotals {
  const line = calculateLineTotalsCents(unitPrice, quantity, taxExempt, taxSettings);
  return {
    subtotal: fromCents(line.subtotalCents),
    tax: fromCents(line.taxCents),
    total: fromCents(line.totalCents),
  };
}

export interface PurchaseSummary {
  itemCount: number;
  subtotal: number;
  tax: number;
  total: number;
  taxExemptCount: number;
  /** e.g. "BC — GST 5% + PST 7% (12%)" or "Custom — 8.5%". */
  taxRateLabel: string;
  taxInclusive: boolean;
}

/**
 * Totals for a list of purchase items (`estimated` uses estimated_price;
 * `actual` prefers actual_price and falls back to the estimate).
 */
export function calculatePurchaseSummary(
  items: PurchaseItemRow[],
  taxSettings: TaxSettings,
  priceMode: "estimated" | "actual" = "estimated",
): PurchaseSummary {
  const info = getEffectiveTaxInfo(taxSettings);
  let subtotalCents = 0;
  let taxCents = 0;
  let totalCents = 0;
  let taxExemptCount = 0;

  for (const item of items) {
    const unitPrice =
      priceMode === "actual"
        ? (item.actual_price ?? item.estimated_price ?? 0)
        : (item.estimated_price ?? 0);
    const line = calculateLineTotalsCents(unitPrice, item.quantity, item.tax_exempt, taxSettings);
    subtotalCents += line.subtotalCents;
    taxCents += line.taxCents;
    totalCents += line.totalCents;
    if (item.tax_exempt) taxExemptCount += 1;
  }

  return {
    itemCount: items.length,
    subtotal: fromCents(subtotalCents),
    tax: fromCents(taxCents),
    total: fromCents(totalCents),
    taxExemptCount,
    taxRateLabel: info.label,
    taxInclusive: info.taxInclusive,
  };
}

export interface PurchaseExpenseInput {
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: string | null;
}

/** Expense row fields for an item marked bought (amount = line total incl. tax). */
export function buildPurchaseExpenseInput(
  item: Pick<PurchaseItemRow, "name" | "category" | "store_location" | "tax_exempt">,
  bought: Pick<BoughtPayload, "actual_price" | "quantity">,
  taxSettings: TaxSettings,
  todayIso: IsoDate,
): PurchaseExpenseInput {
  const line = calculateLineTotalsCents(
    bought.actual_price,
    bought.quantity,
    item.tax_exempt,
    taxSettings,
  );
  const suffix = bought.quantity === 1 ? "" : ` × ${bought.quantity}`;
  return {
    title: `${item.name}${suffix}`,
    amount: fromCents(line.totalCents),
    category: getPurchaseCategoryLabel(item.category),
    spent_on: todayIso,
    note: item.store_location ? `Bought at ${item.store_location}` : null,
  };
}

/** Filter by Planned/History + category pill + list filter and sort (newest first). */
export function filterPurchaseItems(
  items: PurchaseItemRow[],
  status: PurchaseItemStatus,
  category: PurchaseCategoryFilter = "all",
  listFilter: string = "all",
): PurchaseItemRow[] {
  return items
    .filter((item) => {
      if (item.status !== status) return false;
      if (category !== "all" && item.category !== category) return false;
      if (listFilter === "all") return true;
      if (listFilter === "none") return item.list_id === null;
      return item.list_id === listFilter;
    })
    .sort((a, b) => {
      if (status === "bought") {
        const aTime = a.purchased_at ?? a.updated_at ?? a.created_at;
        const bTime = b.purchased_at ?? b.updated_at ?? b.created_at;
        if (aTime !== bTime) return aTime < bTime ? 1 : -1;
      }
      if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
      return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
    });
}

export interface PurchaseHistorySuggestion {
  name: string;
  category: PurchaseItemCategory;
  storeLocation: string | null;
  unit: string | null;
  quantity: number;
  /** Last paid per-unit price (actual, falling back to the estimate). */
  actualPrice: number | null;
  taxExempt: boolean;
  purchasedAt: IsoTimestamp | null;
}

/**
 * Autocomplete suggestions from purchase history (bought items): case-insensitive
 * name match, deduped by normalized name keeping the most recent purchase,
 * newest first, capped at `limit`. Empty query returns no suggestions.
 */
export function getPurchaseHistorySuggestions(
  items: PurchaseItemRow[],
  query: string,
  limit = 5,
): PurchaseHistorySuggestion[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length === 0) return [];

  const latestByName = new Map<string, PurchaseItemRow>();
  for (const item of items) {
    if (item.status !== "bought") continue;
    const key = item.name.trim().toLowerCase();
    if (key.length === 0 || !key.includes(normalizedQuery)) continue;
    const existing = latestByName.get(key);
    if (!existing) {
      latestByName.set(key, item);
      continue;
    }
    const existingAt = existing.purchased_at ?? existing.created_at;
    const itemAt = item.purchased_at ?? item.created_at;
    if (itemAt > existingAt) latestByName.set(key, item);
  }

  return [...latestByName.values()]
    .sort((a, b) => {
      const aAt = a.purchased_at ?? a.created_at;
      const bAt = b.purchased_at ?? b.created_at;
      if (aAt !== bAt) return aAt < bAt ? 1 : -1;
      return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
    })
    .slice(0, Math.max(0, limit))
    .map((item) => ({
      name: item.name,
      category: item.category,
      storeLocation: item.store_location,
      unit: item.unit,
      quantity: item.quantity,
      actualPrice: item.actual_price ?? item.estimated_price,
      taxExempt: item.tax_exempt,
      purchasedAt: item.purchased_at,
    }));
}

export interface SupplySyncSource {
  id: string;
  name: string;
  quantity: number;
}

export type SupplySyncPlan =
  | { mode: "update"; consumableId: string; quantity: number; lastPrice: number }
  | {
      mode: "create";
      name: string;
      category: string;
      quantity: number;
      unit: string | null;
      lastPrice: number;
    };

/**
 * Decide how Mark bought syncs Supplies: restock the chosen supply id, else
 * match an existing supply by case-insensitive name, else create a new one.
 * Quantity increases by the bought quantity; `lastPrice` is the actual unit price.
 */
export function planSupplySync(input: {
  consumables: SupplySyncSource[];
  itemName: string;
  categoryLabel: string;
  unit: string | null;
  preferredSupplyId: string | null;
  purchasedQuantity: number;
  actualPrice: number;
}): SupplySyncPlan {
  const quantity = roundMoney(input.purchasedQuantity);
  const lastPrice = roundMoney(Math.max(0, input.actualPrice));

  const preferred = input.preferredSupplyId
    ? (input.consumables.find((item) => item.id === input.preferredSupplyId) ?? null)
    : null;
  const normalizedName = input.itemName.trim().toLowerCase();
  const matched =
    preferred ??
    input.consumables.find((item) => item.name.trim().toLowerCase() === normalizedName) ??
    null;

  if (matched) {
    return {
      mode: "update",
      consumableId: matched.id,
      quantity: roundMoney(matched.quantity + quantity),
      lastPrice,
    };
  }

  return {
    mode: "create",
    name: input.itemName.trim(),
    category: input.categoryLabel,
    quantity,
    unit: input.unit,
    lastPrice,
  };
}

export type NewPurchaseSupplyPlan =
  | { mode: "link"; consumableId: string }
  | {
      mode: "create";
      name: string;
      category: string;
      quantity: number;
      unit: string | null;
      restockThreshold: number;
    };

/**
 * Decide how a NEW planned purchase optionally adds a Supply (v1.7.1): link an
 * existing supply with the same name (case-insensitive), else create a new one
 * with the item's quantity (no price yet — Mark bought records the price).
 */
export function planSupplyForNewPurchase(input: {
  consumables: SupplySyncSource[];
  itemName: string;
  categoryLabel: string;
  quantity: number;
  unit: string | null;
}): NewPurchaseSupplyPlan {
  const normalizedName = input.itemName.trim().toLowerCase();
  const matched =
    input.consumables.find((item) => item.name.trim().toLowerCase() === normalizedName) ?? null;
  if (matched) {
    return { mode: "link", consumableId: matched.id };
  }
  return {
    mode: "create",
    name: input.itemName.trim(),
    category: input.categoryLabel,
    quantity: roundMoney(Math.max(0, input.quantity)),
    unit: input.unit,
    restockThreshold: 1,
  };
}

/** "Bought Dec 20" label from a `purchased_at` timestamp (null when unset/invalid). */
export function getPurchaseDateLabel(purchasedAt: IsoTimestamp | null | undefined): string | null {
  if (!purchasedAt) return null;
  const parsed = new Date(purchasedAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return `Bought ${formatShortDate(toLocalIsoDate(parsed))}`;
}

/** "Target today" / "Target tomorrow" / "Target Dec 26" label for a planned date. */
export function getPlannedDateLabel(
  plannedDate: IsoDate | null | undefined,
  todayIso: IsoDate = getLocalTodayIso(),
): string | null {
  if (!plannedDate) return null;
  if (plannedDate === todayIso) return "Target today";
  const [yearPart, monthPart, dayPart] = todayIso.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(yearPart ?? 1970, (monthPart ?? 1) - 1, (dayPart ?? 1) + 1));
  const tomorrowIso = `${tomorrow.getUTCFullYear()}-${String(tomorrow.getUTCMonth() + 1).padStart(2, "0")}-${String(tomorrow.getUTCDate()).padStart(2, "0")}`;
  if (plannedDate === tomorrowIso) return "Target tomorrow";
  return `Target ${formatShortDate(plannedDate, todayIso)}`;
}

function isMissingTableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42P01" || code === "PGRST205") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return (
    typeof message === "string" &&
    /purchase_(items|lists)/i.test(message) &&
    /(does not exist|could not find)/i.test(message)
  );
}

export function getPurchaseErrorMessage(error: unknown): string {
  if (isMissingTableError(error)) {
    return "Buying isn't available yet. Please try again later.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong with your Buying list. Please try again.";
}
