import type { IsoDate } from "@/types/contracts";

/**
 * Pure Global Search rules (v1.7.0, QA batch 2): tokenized case-insensitive
 * matching over in-memory records, prefix-first ranking, a 3-per-kind /
 * 24-total result cap, and the screen each kind opens.
 *
 * Privacy: callers only ever pass safe display fields — ID cards search on
 * label + card type only (never `document_number` / masked strings) and Vault
 * documents search on title + doc type only.
 */

export type SearchResultKind =
  | "task"
  | "event"
  | "bill"
  | "expense"
  | "purchase"
  | "supply"
  | "job"
  | "maintenance"
  | "lease"
  | "vehicle"
  | "note"
  | "contact"
  | "document"
  | "id_card";

export const SEARCH_KIND_ORDER: SearchResultKind[] = [
  "task",
  "event",
  "bill",
  "expense",
  "purchase",
  "supply",
  "job",
  "maintenance",
  "lease",
  "vehicle",
  "note",
  "contact",
  "document",
  "id_card",
];

export const SEARCH_KIND_LABELS: Record<SearchResultKind, string> = {
  task: "Task",
  event: "Event",
  bill: "Bill",
  expense: "Expense",
  purchase: "Purchase",
  supply: "Supply",
  job: "Job",
  maintenance: "Maintenance",
  lease: "Lease",
  vehicle: "Vehicle",
  note: "Note",
  contact: "Contact",
  document: "Document",
  id_card: "ID card",
};

export const SEARCH_MAX_PER_KIND = 3;
export const SEARCH_MAX_TOTAL = 24;
export const SEARCH_MIN_QUERY_LENGTH = 2;

export interface SearchDoc {
  kind: SearchResultKind;
  id: string;
  /** Primary display label (title / name). */
  title: string;
  /** Calm secondary line (type / category / date). */
  subtitle: string;
  /** Extra searchable words (safe fields only). */
  keywords: string[];
  /** Value forwarded as `?q=` when the destination screen filters by text. */
  query: string | null;
  /** ISO date used for ordering / calendar jumps when present. */
  date: IsoDate | null;
}

export interface SearchResult extends SearchDoc {
  score: number;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Lowercase query tokens (deduped, max 6). */
export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeText(query);
  if (normalized.length === 0) return [];
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const token of normalized.split(" ")) {
    if (token.length === 0 || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
    if (tokens.length >= 6) break;
  }
  return tokens;
}

/** Query is long enough to search (avoids matching everything on 1 char). */
export function isSearchQueryReady(query: string): boolean {
  return normalizeText(query).length >= SEARCH_MIN_QUERY_LENGTH;
}

function scoreField(field: string, token: string, weight: number): number {
  const normalized = normalizeText(field);
  if (normalized.length === 0) return 0;
  if (normalized.startsWith(token)) return weight * 3;
  if (normalized.includes(` ${token}`)) return weight * 2;
  if (normalized.includes(token)) return weight;
  return 0;
}

/** Score a doc against query tokens (null when any token is missing). */
export function scoreSearchDoc(doc: SearchDoc, tokens: string[]): number | null {
  if (tokens.length === 0) return null;
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    best = Math.max(best, scoreField(doc.title, token, 2));
    for (const keyword of doc.keywords) {
      best = Math.max(best, scoreField(keyword, token, 1.2));
    }
    best = Math.max(best, scoreField(doc.subtitle, token, 0.8));
    if (best <= 0) return null;
    total += best;
  }
  return Math.round(total * 100) / 100;
}

function compareResults(a: SearchResult, b: SearchResult): number {
  if (b.score !== a.score) return b.score - a.score;
  const titleComparison = a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  if (titleComparison !== 0) return titleComparison;
  return a.id.localeCompare(b.id);
}

/**
 * Search docs: every token must match, prefix matches rank first, at most
 * 3 results per kind and 24 overall.
 */
export function searchDocs(docs: SearchDoc[], query: string): SearchResult[] {
  if (!isSearchQueryReady(query)) return [];
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return [];

  const scored: SearchResult[] = [];
  for (const doc of docs) {
    const score = scoreSearchDoc(doc, tokens);
    if (score === null) continue;
    scored.push({ ...doc, score });
  }
  scored.sort(compareResults);

  const perKind: Record<string, number> = {};
  const capped: SearchResult[] = [];
  for (const result of scored) {
    const count = perKind[result.kind] ?? 0;
    if (count >= SEARCH_MAX_PER_KIND) continue;
    perKind[result.kind] = count + 1;
    capped.push(result);
    if (capped.length >= SEARCH_MAX_TOTAL) break;
  }
  return capped;
}

export interface SearchHref {
  pathname: string;
  params: Record<string, string>;
}

/** Screen + route params for opening a search result. */
export function buildSearchHref(doc: SearchDoc): SearchHref {
  const withParams = (
    pathname: string,
    params: Record<string, string | null | undefined>,
  ): SearchHref => {
    const cleaned: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string" && value.length > 0) cleaned[key] = value;
    }
    return { pathname, params: cleaned };
  };

  switch (doc.kind) {
    case "task":
      return withParams("/plan", { view: "tasks" });
    case "event":
      return withParams("/plan", { view: "calendar", date: doc.date });
    case "bill":
      return withParams("/budget", { section: "fund" });
    case "expense":
      return withParams("/budget", { section: "exin" });
    case "purchase":
      return withParams("/budget", { section: "purchases" });
    case "supply":
      return withParams("/supplies", {});
    case "job":
      return withParams("/work", {});
    case "maintenance":
      return withParams("/maintenance", {});
    case "lease":
      return withParams("/lease", {});
    case "vehicle":
      return withParams("/vehicles", {});
    case "note":
      return withParams("/notes", { q: doc.query ?? doc.title });
    case "contact":
      return withParams("/contacts", { q: doc.query ?? doc.title });
    case "document":
      return withParams("/vault", { q: doc.query ?? doc.title });
    case "id_card":
      return withParams("/ids", {});
  }
}
