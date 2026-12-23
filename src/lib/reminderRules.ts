import { addDaysIso } from "@/lib/calendarRules";
import { formatIsoDateDisplay } from "@/lib/calendarPickerRules";
import { parseScheduleEntries } from "@/lib/workRules";
import type { IsoDate, JobScheduleEntry } from "@/types/contracts";

/**
 * Pure date-reminder rules (v1.7.0, QA batch 2): lead-time options, reminder
 * candidates derived from vehicle renewals / lease dates / maintenance /
 * ID expiry / Work schedule dates, and a deterministic schedule plan.
 * Zero runtime side effects so the logic can be executed directly with Node.
 *
 * Reminder keys mirror the Plan Calendar item ids (`${sourceId}:${suffix}`)
 * so the agenda bell and the device scheduler agree on one key per date.
 */

export type ReminderLeadKey = "off" | "1h" | "1d" | "1w";

export interface ReminderLeadOption {
  value: ReminderLeadKey;
  label: string;
  /** Minutes before the reminder date; null = off. */
  minutes: number | null;
}

export const REMINDER_LEAD_OPTIONS: ReminderLeadOption[] = [
  { value: "off", label: "Off", minutes: null },
  { value: "1h", label: "1 hour before", minutes: 60 },
  { value: "1d", label: "1 day before", minutes: 60 * 24 },
  { value: "1w", label: "1 week before", minutes: 60 * 24 * 7 },
];

export const REMINDER_DEFAULT_LEAD: ReminderLeadKey = "1d";
/** Local hour all-day dates notify at (09:00). */
export const REMINDER_DEFAULT_HOUR = 9;
export const MAX_SCHEDULED_REMINDERS = 60;

export function isReminderLeadKey(value: unknown): value is ReminderLeadKey {
  return value === "off" || value === "1h" || value === "1d" || value === "1w";
}

export function getReminderLeadMinutes(lead: ReminderLeadKey): number | null {
  return REMINDER_LEAD_OPTIONS.find((option) => option.value === lead)?.minutes ?? null;
}

export function getReminderLeadLabel(lead: ReminderLeadKey): string {
  return REMINDER_LEAD_OPTIONS.find((option) => option.value === lead)?.label ?? "Off";
}

export interface ReminderCandidate {
  /** Stable key shared with Plan Calendar item ids. */
  key: string;
  date: IsoDate;
  title: string;
  /** Short event label, e.g. "Insurance renewal" / "Lease ends". */
  label: string;
}

export interface ReminderCandidateSources {
  vehicles?: {
    id: string;
    name: string;
    insurance_renewal_date: IsoDate | null;
    registration_renewal_date: IsoDate | null;
    next_service_date: IsoDate | null;
  }[];
  leases?: {
    id: string;
    property_label: string | null;
    lease_start: IsoDate | null;
    lease_end: IsoDate | null;
    notice_days_before: number;
    insurance_renewal_date: IsoDate | null;
  }[];
  maintenance?: { id: string; title: string; scheduled_date: IsoDate | null }[];
  idCards?: { id: string; label: string; expiry_date: IsoDate | null }[];
  jobs?: { id: string; name: string; is_active: boolean; schedule_entries: JobScheduleEntry[] }[];
}

/** All dated reminder candidates (past + future) from the household records. */
export function collectReminderCandidates(sources: ReminderCandidateSources): ReminderCandidate[] {
  const candidates: ReminderCandidate[] = [];

  for (const vehicle of sources.vehicles ?? []) {
    if (vehicle.insurance_renewal_date) {
      candidates.push({
        key: `${vehicle.id}:insurance`,
        date: vehicle.insurance_renewal_date,
        title: vehicle.name,
        label: "Insurance renewal",
      });
    }
    if (vehicle.registration_renewal_date) {
      candidates.push({
        key: `${vehicle.id}:registration`,
        date: vehicle.registration_renewal_date,
        title: vehicle.name,
        label: "Registration renewal",
      });
    }
    if (vehicle.next_service_date) {
      candidates.push({
        key: `${vehicle.id}:service`,
        date: vehicle.next_service_date,
        title: vehicle.name,
        label: "Service due",
      });
    }
  }

  for (const lease of sources.leases ?? []) {
    const title = lease.property_label?.trim() || "Lease";
    if (lease.lease_start) {
      candidates.push({
        key: `${lease.id}:start`,
        date: lease.lease_start,
        title,
        label: "Lease starts",
      });
    }
    if (lease.lease_end) {
      candidates.push({ key: `${lease.id}:end`, date: lease.lease_end, title, label: "Lease ends" });
      candidates.push({
        key: `${lease.id}:notice`,
        date: addDaysIso(lease.lease_end, -Math.max(0, lease.notice_days_before)),
        title,
        label: "Notice deadline",
      });
    }
    if (lease.insurance_renewal_date) {
      candidates.push({
        key: `${lease.id}:insurance`,
        date: lease.insurance_renewal_date,
        title,
        label: "Insurance renewal",
      });
    }
  }

  for (const request of sources.maintenance ?? []) {
    if (!request.scheduled_date) continue;
    candidates.push({
      key: `${request.id}:scheduled`,
      date: request.scheduled_date,
      title: request.title,
      label: "Scheduled maintenance",
    });
  }

  for (const card of sources.idCards ?? []) {
    if (!card.expiry_date) continue;
    candidates.push({
      key: `${card.id}:expiry`,
      date: card.expiry_date,
      title: card.label,
      label: "ID expires",
    });
  }

  for (const job of sources.jobs ?? []) {
    if (!job.is_active) continue;
    for (const entry of parseScheduleEntries(job.schedule_entries ?? [])) {
      candidates.push({
        key: `${job.id}:${entry.date}`,
        date: entry.date,
        title: job.name,
        label: "Work shift",
      });
    }
  }

  return candidates;
}

/** Local `hour`:00 on an ISO date (null when the date is malformed). */
export function buildReminderTriggerDate(
  dateIso: IsoDate,
  hour: number = REMINDER_DEFAULT_HOUR,
): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  const safeHour = Math.min(23, Math.max(0, Math.round(hour)));
  return new Date(year, month - 1, day, safeHour, 0, 0, 0);
}

/**
 * When a reminder should fire for `dateIso` at lead `lead`:
 * - day leads ("1d" / "1w") fire at the default hour on the earlier date
 * - "1h" fires one hour before the default hour on the date itself
 * Returns null when off, malformed, or already in the past.
 */
export function computeReminderTrigger(
  dateIso: IsoDate,
  lead: ReminderLeadKey,
  now: Date,
  hour: number = REMINDER_DEFAULT_HOUR,
): Date | null {
  const minutes = getReminderLeadMinutes(lead);
  if (minutes === null) return null;
  const base = buildReminderTriggerDate(dateIso, hour);
  if (!base) return null;
  let trigger: Date;
  if (minutes % (60 * 24) === 0) {
    const shifted = addDaysIso(dateIso, -Math.round(minutes / (60 * 24)));
    const shiftedBase = buildReminderTriggerDate(shifted, hour);
    if (!shiftedBase) return null;
    trigger = shiftedBase;
  } else {
    trigger = new Date(base.getTime() - minutes * 60 * 1000);
  }
  if (trigger.getTime() <= now.getTime()) return null;
  return trigger;
}

export interface ReminderPlanEntry extends ReminderCandidate {
  triggerAt: Date;
  /** Stable identity for change detection (`key|triggerIso`). */
  signature: string;
}

export function buildReminderSignature(key: string, triggerAt: Date): string {
  return `${key}|${triggerAt.toISOString()}`;
}

/** Deterministic schedule plan for the user's enabled reminder keys. */
export function buildReminderPlan(
  candidates: ReminderCandidate[],
  enabledKeys: Iterable<string>,
  lead: ReminderLeadKey,
  now: Date,
  hour: number = REMINDER_DEFAULT_HOUR,
): ReminderPlanEntry[] {
  if (lead === "off") return [];
  const keySet = enabledKeys instanceof Set ? enabledKeys : new Set(enabledKeys);
  if (keySet.size === 0) return [];
  const plan: ReminderPlanEntry[] = [];
  for (const candidate of candidates) {
    if (!keySet.has(candidate.key)) continue;
    const triggerAt = computeReminderTrigger(candidate.date, lead, now, hour);
    if (!triggerAt) continue;
    plan.push({
      ...candidate,
      triggerAt,
      signature: buildReminderSignature(candidate.key, triggerAt),
    });
  }
  plan.sort(
    (a, b) => a.triggerAt.getTime() - b.triggerAt.getTime() || a.key.localeCompare(b.key),
  );
  return plan.slice(0, MAX_SCHEDULED_REMINDERS);
}

/** Notification title + body for a reminder candidate. */
export function formatReminderNotification(candidate: ReminderCandidate): {
  title: string;
  body: string;
} {
  return {
    title: candidate.title,
    body: `${candidate.label} · ${formatIsoDateDisplay(candidate.date)}`,
  };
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

/** "Dec 26 at 9:00 AM" for the Settings next-reminder line. */
export function formatReminderWhen(date: Date): string {
  const month = MONTHS_SHORT[date.getMonth()] ?? "";
  const hours = date.getHours();
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month} ${date.getDate()} at ${hour12}:${minutes} ${suffix}`;
}
