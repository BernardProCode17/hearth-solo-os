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
  updated_at: IsoTimestamp;
  created_at?: IsoTimestamp;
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
