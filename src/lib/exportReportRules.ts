import {
  EXPORT_SCHEMA_VERSION,
  EXPORT_TABLE_KEYS,
  type DataExportPayload,
  type ExportTableKey,
} from "@/lib/exportRules";
import {
  EXPORT_TABLE_LABELS,
  formatExportCell,
  getExportColumns,
} from "@/lib/exportCsvRules";
import { escapeHtml } from "@/lib/safetyRules";

/**
 * Pure printable HTML for the Data & Safety PDF summary export (v1.5.2): a
 * clean Warm Linen / Deep Forest Sage report rendered to PDF with expo-print.
 * Every populated table gets a compact table (capped at REPORT_ROW_LIMIT rows -
 * the CSV export carries full tables, JSON carries everything). Zero runtime
 * dependencies so it can be executed with Node.
 */

export const REPORT_ROW_LIMIT = 200;

const REPORT_STYLES = [
  "body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1F2421;background:#FFFFFF;margin:24px;font-size:11px;line-height:1.45;}",
  "h1{color:#3B5F4E;font-size:22px;margin:0 0 4px;font-weight:700;}",
  "h2{color:#3B5F4E;font-size:13px;margin:22px 0 6px;padding-bottom:4px;border-bottom:1px solid #E8E3DA;font-weight:600;}",
  ".count{color:#6E6A63;font-weight:400;font-size:11px;}",
  ".meta{color:#6E6A63;font-size:10.5px;margin:2px 0;}",
  ".note{color:#6E6A63;font-size:10px;font-style:italic;margin:4px 0 0;}",
  "table{border-collapse:collapse;width:100%;margin-top:4px;}",
  "table.summary{margin-top:10px;width:auto;min-width:260px;}",
  "th{background:#EBF1EE;color:#3B5F4E;text-align:left;padding:4px 6px;border:1px solid #E8E3DA;font-weight:600;font-size:10px;}",
  "td{padding:4px 6px;border:1px solid #E8E3DA;vertical-align:top;word-break:break-word;font-size:10px;}",
  ".num{text-align:right;}",
].join("");

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Local "YYYY-MM-DD HH:MM" timestamp (falls back to the raw ISO string). */
export function formatReportTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

function buildTableSection(key: ExportTableKey, rows: unknown[]): string {
  const columns = getExportColumns(rows);
  if (columns.length === 0) return "";
  const shown = rows.slice(0, REPORT_ROW_LIMIT);
  const header = columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("");
  const body = shown
    .map((row) => {
      const record = (row && typeof row === "object" && !Array.isArray(row) ? row : {}) as Record<
        string,
        unknown
      >;
      return `<tr>${columns
        .map((column) => `<td>${escapeHtml(formatExportCell(record[column]))}</td>`)
        .join("")}</tr>`;
    })
    .join("");
  const title = `${escapeHtml(EXPORT_TABLE_LABELS[key])} <span class="count">(${rows.length})</span>`;
  const more =
    rows.length > shown.length
      ? `<p class="note">Showing the first ${shown.length} of ${rows.length} rows - export CSV for the full table.</p>`
      : "";
  return `<h2>${title}</h2><table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>${more}`;
}

/** Print-ready HTML summary of a full data export payload. */
export function buildDataExportHtml(payload: DataExportPayload): string {
  const populatedKeys = EXPORT_TABLE_KEYS.filter((key) => (payload.data[key]?.length ?? 0) > 0);
  const accountEmail = payload.user.email ? escapeHtml(payload.user.email) : "Not set";
  const summaryRows = populatedKeys
    .map(
      (key) =>
        `<tr><td>${escapeHtml(EXPORT_TABLE_LABELS[key])}</td><td class="num">${payload.data[key]?.length ?? 0}</td></tr>`,
    )
    .join("");
  const sections = populatedKeys
    .map((key) => buildTableSection(key, payload.data[key] ?? []))
    .join("");
  const summaryTable =
    populatedKeys.length > 0
      ? `<table class="summary"><thead><tr><th>Table</th><th class="num">Rows</th></tr></thead><tbody>${summaryRows}</tbody></table>`
      : `<p class="note">No data exported yet.</p>`;

  return [
    "<!doctype html><html><head><meta charset=\"utf-8\" /><title>Keepwell OS data export</title>",
    `<style>${REPORT_STYLES}</style></head><body>`,
    "<h1>Keepwell OS - Solo OS data export</h1>",
    `<p class="meta">Exported ${escapeHtml(formatReportTimestamp(payload.exported_at))} &middot; Account: ${accountEmail} &middot; Schema v${EXPORT_SCHEMA_VERSION}</p>`,
    `<p class="meta">${populatedKeys.length} of ${EXPORT_TABLE_KEYS.length} tables have data.</p>`,
    summaryTable,
    sections,
    "<p class=\"note\">Vault files, ID scans, maintenance photos, and avatars are stored privately in Supabase Storage and appear here as metadata only. Use Export JSON for the complete backup or Export CSV for full tables.</p>",
    "</body></html>",
  ].join("");
}
