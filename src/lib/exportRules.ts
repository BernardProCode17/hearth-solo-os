/**
 * Pure rules for the full JSON data export: table keys, filename, counts, and
 * payload/serialization shape. Zero runtime dependencies (Node-testable).
 */

export const EXPORT_SCHEMA_VERSION = 1;
export const EXPORT_APP_NAME = "Keepwell OS — Solo OS";

export const EXPORT_TABLE_KEYS = [
  "profiles",
  "home_profile",
  "tasks",
  "task_logs",
  "calendar_events",
  "budget_bills",
  "expenses",
  "notes",
  "notebooks",
  "consumables",
  "documents",
  "emergency_card",
  "purchase_items",
  "purchase_lists",
  "jobs",
  "work_shifts",
  "income_entries",
  "maintenance_requests",
  "lease_profiles",
  "condition_logs",
  "vehicles",
  "id_cards",
  "contacts",
] as const;

export type ExportTableKey = (typeof EXPORT_TABLE_KEYS)[number];

export type DataExportData = Record<ExportTableKey, unknown[]>;

export interface DataExportPayload {
  app: string;
  schema_version: number;
  exported_at: string;
  user: { id: string; email: string | null };
  counts: Record<ExportTableKey, number>;
  data: DataExportData;
}

export function getExportDateKey(exportedAt: Date): string {
  const year = exportedAt.getFullYear();
  const month = String(exportedAt.getMonth() + 1).padStart(2, "0");
  const day = String(exportedAt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildExportFilename(exportedAt: Date = new Date()): string {
  return `keepwell-export-${getExportDateKey(exportedAt)}.json`;
}

/** Normalize rows into arrays and compute per-table counts for the export. */
export function buildExportPayload(input: {
  exportedAt?: Date;
  user: { id: string; email: string | null };
  data: Partial<DataExportData>;
}): DataExportPayload {
  const exportedAt = input.exportedAt ?? new Date();
  const data = {} as DataExportData;
  const counts = {} as Record<ExportTableKey, number>;

  for (const key of EXPORT_TABLE_KEYS) {
    const rows = input.data[key] ?? [];
    data[key] = rows;
    counts[key] = rows.length;
  }

  return {
    app: EXPORT_APP_NAME,
    schema_version: EXPORT_SCHEMA_VERSION,
    exported_at: exportedAt.toISOString(),
    user: { id: input.user.id, email: input.user.email ?? null },
    counts,
    data,
  };
}

export function serializeExportPayload(payload: DataExportPayload): string {
  return JSON.stringify(payload, null, 2);
}


/** e.g. "keepwell-export-2026-12-22.pdf" (Data & Safety PDF summary). */
export function buildExportPdfFilename(exportedAt: Date = new Date()): string {
  return `keepwell-export-${getExportDateKey(exportedAt)}.pdf`;
}