import type { IsoTimestamp } from "@/types/contracts";

/**
 * Pure note rules for Notes (#10): token search, pinned/recent sorting,
 * excerpts, and updated labels. Zero runtime dependencies (type-only imports).
 */

export interface NoteLike {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  /** Optional notebook (v1.3.1); null = standalone single note. */
  notebook_id?: string | null;
  /** Private vault Storage paths for attached photos (v1.6.1, migration 018). */
  photo_paths?: string[] | null;
  updated_at: IsoTimestamp;
  created_at?: IsoTimestamp;
}

/** Non-empty private vault photo paths for a note (v1.6.1; migration 018). */
export function getNotePhotoPaths(note: { photo_paths?: string[] | null }): string[] {
  return (note.photo_paths ?? []).map((path) => path.trim()).filter((path) => path.length > 0);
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

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function timestampValue(value: string | undefined | null): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Case-insensitive token search across title + body. Every whitespace-separated
 * token must appear; an empty/whitespace query returns every note.
 */
export function filterNotes<T extends Pick<NoteLike, "title" | "body">>(
  notes: T[],
  query: string,
): T[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return [...notes];

  return notes.filter((note) => {
    const haystack = `${note.title} ${note.body}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

/** Pinned first, then most recently updated, then newest created, then id. */
export function sortNotesForDisplay<T extends NoteLike>(notes: T[]): T[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;

    const updatedDiff = timestampValue(b.updated_at) - timestampValue(a.updated_at);
    if (updatedDiff !== 0) return updatedDiff;

    const createdDiff = timestampValue(b.created_at) - timestampValue(a.created_at);
    if (createdDiff !== 0) return createdDiff;

    return a.id.localeCompare(b.id);
  });
}

export function selectNotes<T extends NoteLike>(notes: T[], query: string): T[] {
  return sortNotesForDisplay(filterNotes(notes, query));
}

/** Single-line excerpt with collapsed whitespace and an ellipsis when truncated. */
export function getNoteExcerpt(body: string, maxLength = 100): string {
  const collapsed = body.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) return "";
  if (collapsed.length <= maxLength) return collapsed;
  const limit = Math.max(0, maxLength - 1);
  return `${collapsed.slice(0, limit).trimEnd()}…`;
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

/** "Updated today" / "Updated Dec 18" (+ year when different). */
export function getNoteUpdatedLabel(updatedAt: IsoTimestamp, todayIso: string): string {
  const parsed = new Date(updatedAt);
  if (Number.isNaN(parsed.getTime())) return "Updated recently";

  const localDate = toLocalIsoDate(parsed);
  if (localDate === todayIso) return "Updated today";
  return `Updated ${formatShortDate(localDate, todayIso)}`;
}

// ------------------------------------------------------------------
// Notebooks (v1.3.1) — group notes into notebooks + Single Notes
// ------------------------------------------------------------------

export type NotebookColor = "blue" | "green" | "amber" | "red" | "purple" | "slate";

export const NOTEBOOK_COLOR_OPTIONS: { value: NotebookColor; label: string; hex: string }[] = [
  { value: "blue", label: "Blue", hex: "#2563EB" },
  { value: "green", label: "Green", hex: "#16A34A" },
  { value: "amber", label: "Amber", hex: "#D97706" },
  { value: "red", label: "Red", hex: "#DC2626" },
  { value: "purple", label: "Purple", hex: "#7C3AED" },
  { value: "slate", label: "Slate", hex: "#64748B" },
];

export const DEFAULT_NOTEBOOK_COLOR: NotebookColor = "blue";

export function isNotebookColor(value: unknown): value is NotebookColor {
  return (
    typeof value === "string" && NOTEBOOK_COLOR_OPTIONS.some((option) => option.value === value)
  );
}

/** Hex dot colour for a stored notebook colour (unknown/null falls back to blue). */
export function getNotebookColorHex(color: string | null | undefined): string {
  const match = NOTEBOOK_COLOR_OPTIONS.find((option) => option.value === (color ?? "").trim().toLowerCase());
  return match?.hex ?? "#2563EB";
}

export interface NotebookLike {
  id: string;
  title: string;
  color: string | null;
  updated_at?: IsoTimestamp;
  created_at?: IsoTimestamp;
}

export interface NotebookDraftInput {
  title: string;
  color: string;
}

export interface NotebookPayload {
  title: string;
  color: string | null;
}

export type NotebookDraftResult =
  | { ok: true; payload: NotebookPayload }
  | { ok: false; error: string };

export function buildNotebookDraft(row: NotebookLike | null): NotebookDraftInput {
  if (!row) return { title: "", color: DEFAULT_NOTEBOOK_COLOR };
  return {
    title: row.title,
    color: isNotebookColor(row.color) ? row.color : DEFAULT_NOTEBOOK_COLOR,
  };
}

export function validateNotebookDraft(draft: NotebookDraftInput): NotebookDraftResult {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Enter a notebook name." };
  const color = draft.color.trim().toLowerCase();
  if (color.length > 0 && !isNotebookColor(color)) {
    return { ok: false, error: "Choose a valid notebook colour." };
  }
  return { ok: true, payload: { title, color: color.length > 0 ? color : null } };
}

/** Notebooks A→Z by title (case-insensitive), then id. */
export function sortNotebooks<T extends NotebookLike>(notebooks: T[]): T[] {
  return [...notebooks].sort((a, b) => {
    const titleDiff = a.title.localeCompare(b.title, "en", { sensitivity: "base" });
    if (titleDiff !== 0) return titleDiff;
    return a.id.localeCompare(b.id);
  });
}

export interface NotebookNotesGroup<
  T extends NoteLike = NoteLike,
  N extends NotebookLike = NotebookLike,
> {
  notebook: N;
  notes: T[];
}

export interface NotebookGrouping<
  T extends NoteLike = NoteLike,
  N extends NotebookLike = NotebookLike,
> {
  /** Notes with no notebook (or an unknown/deleted notebook id). */
  singleNotes: T[];
  groups: NotebookNotesGroup<T, N>[];
}

/**
 * Split notes into standalone Single Notes and per-notebook groups (notebooks
 * sorted A→Z, notes sorted pinned-first / recent inside each group). Notes
 * whose `notebook_id` no longer matches a notebook fall back to Single Notes.
 */
export function groupNotesByNotebook<T extends NoteLike, N extends NotebookLike>(
  notes: T[],
  notebooks: N[],
): NotebookGrouping<T, N> {
  const sortedNotebooks = sortNotebooks(notebooks);
  const knownIds = new Set(sortedNotebooks.map((notebook) => notebook.id));
  const groups: NotebookNotesGroup<T, N>[] = sortedNotebooks.map((notebook) => ({
    notebook,
    notes: sortNotesForDisplay(notes.filter((note) => note.notebook_id === notebook.id)),
  }));
  const singleNotes = sortNotesForDisplay(
    notes.filter((note) => !note.notebook_id || !knownIds.has(note.notebook_id)),
  );
  return { singleNotes, groups };
}

/** The notebook a note belongs to (null for standalone notes / removed notebooks). */
export function getNotebookForNote<T extends NotebookLike>(
  note: Pick<NoteLike, "notebook_id">,
  notebooks: T[],
): T | null {
  if (!note.notebook_id) return null;
  return notebooks.find((notebook) => notebook.id === note.notebook_id) ?? null;
}

/** Note count per notebook id (derived client-side; no stored counter column). */
export function countNotesByNotebook(
  notes: Pick<NoteLike, "notebook_id">[],
  notebooks: NotebookLike[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const notebook of notebooks) counts[notebook.id] = 0;
  for (const note of notes) {
    const notebookId = note.notebook_id;
    if (!notebookId) continue;
    const current = counts[notebookId];
    if (current !== undefined) counts[notebookId] = current + 1;
  }
  return counts;
}
