import {
  EXPORT_TABLE_KEYS,
  getExportDateKey,
  type DataExportPayload,
  type ExportTableKey,
} from "@/lib/exportRules";

/**
 * Pure CSV rules for the Data & Safety export (v1.5.2): spreadsheet-ready
 * one-file-per-table exports built from the same payload as the JSON export.
 * Columns are derived from the rows (id / created_at / updated_at first), cells
 * are RFC 4180 escaped, arrays join with "; ", booleans become yes/no, and the
 * file starts with a UTF-8 BOM so Excel opens it cleanly. Zero runtime deps.
 */

export const EXPORT_TABLE_LABELS: Record<ExportTableKey, string> = {
  profiles: "Profile",
  home_profile: "Home setup",
  tasks: "Tasks",
  task_logs: "Task log",
  calendar_events: "Calendar events",
  budget_bills: "Bills",
  expenses: "Expenses",
  notes: "Notes",
  notebooks: "Notebooks",
  consumables: "Supplies",
  documents: "Documents (metadata)",
  emergency_card: "Safety & ICE Card",
  purchase_items: "Purchase items",
  purchase_lists: "Purchase lists",
  jobs: "Jobs",
  work_shifts: "Work shifts",
  income_entries: "Other income",
  maintenance_requests: "Maintenance requests",
  lease_profiles: "Lease profiles",
  condition_logs: "Condition log",
  vehicles: "Vehicles",
  id_cards: "ID cards (metadata)",
  contacts: "Contacts",
};

export interface CsvTableOption {
  key: ExportTableKey;
  label: string;
}

export const CSV_TABLE_OPTIONS: CsvTableOption[] = EXPORT_TABLE_KEYS.map((key) => ({
  key,
  label: EXPORT_TABLE_LABELS[key],
}));

/** UTF-8 BOM so Excel reads accents and symbols correctly. */
export const CSV_BOM = "\uFEFF";

const COLUMN_PRIORITY = ["id", "created_at", "updated_at"];

/** Plain-text cell value (shared by CSV and the PDF report tables). */
export function formatExportCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item === null || item === undefined) return "";
        if (typeof item === "object") return JSON.stringify(item);
        return String(item);
      })
      .filter((part) => part.length > 0)
      .join("; ");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** RFC 4180 cell escaping (quotes doubled, wrapped when needed). */
export function escapeCsvCell(value: unknown): string {
  const text = formatExportCell(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Union of row keys in first-seen order with id / timestamps first. */
export function getExportColumns(rows: unknown[]): string[] {
  const seen = new Set<string>();
  const columns: string[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    for (const key of Object.keys(row as Record<string, unknown>)) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }
  const prioritized = COLUMN_PRIORITY.filter((key) => seen.has(key));
  return [...prioritized, ...columns.filter((key) => !COLUMN_PRIORITY.includes(key))];
}

/** CSV text for a list of rows (header + rows, CRLF, UTF-8 BOM). */
export function buildCsvForRows(rows: unknown[]): string {
  const columns = getExportColumns(rows);
  if (columns.length === 0) return CSV_BOM + "\r\n";
  const lines = [columns.map((column) => escapeCsvCell(column)).join(",")];
  for (const row of rows) {
    const record = (row && typeof row === "object" && !Array.isArray(row) ? row : {}) as Record<
      string,
      unknown
    >;
    lines.push(columns.map((column) => escapeCsvCell(record[column])).join(","));
  }
  return CSV_BOM + lines.join("\r\n") + "\r\n";
}

/** CSV text for one table of an export payload. */
export function buildCsvForTable(
  payload: Pick<DataExportPayload, "data">,
  tableKey: ExportTableKey,
): string {
  return buildCsvForRows(payload.data[tableKey] ?? []);
}

/** e.g. "keepwell-tasks-2026-12-22.csv". */
export function buildCsvFilename(tableKey: ExportTableKey, exportedAt: Date = new Date()): string {
  return `keepwell-${tableKey.replace(/_/g, "-")}-${getExportDateKey(exportedAt)}.csv`;
}
