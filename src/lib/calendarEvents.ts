import { supabase } from "@/lib/supabase";
import { sanitizeItemReminders } from "@/lib/itemReminderRules";
import type {
  CalendarEventRow,
  CalendarEventUpdate,
  IsoTimestamp,
  ItemReminder,
} from "@/types/contracts";

/**
 * Calendar events data access (non-task events). Every write is scoped by
 * `user_id` and verifies the affected row; UI CRUD arrives with Quick Create [C7].
 * v1.8.1: `reminders` (ItemReminder[], migration 021) is sanitised on write.
 */

export interface CalendarEventCreateInput {
  title: string;
  notes?: string | null;
  starts_at: IsoTimestamp;
  ends_at?: IsoTimestamp | null;
  all_day?: boolean;
  location?: string | null;
  reminders?: ItemReminder[];
}

export type CalendarEventUpdateInput = Partial<CalendarEventCreateInput>;

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Event title is required.");
  }
  return trimmed;
}

function assertValidTimestamp(value: string, label: string): void {
  if (Number.isNaN(new Date(value).getTime())) {
    throw new Error(`${label} is not a valid date/time.`);
  }
}

function assertRange(startsAt: IsoTimestamp, endsAt: IsoTimestamp | null | undefined): void {
  if (!endsAt) return;
  assertValidTimestamp(startsAt, "Start");
  assertValidTimestamp(endsAt, "End");
  if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
    throw new Error("End time must be at or after the start time.");
  }
}

/** All events for a user, ordered by start time. */
export async function fetchCalendarEvents(userId: string): Promise<CalendarEventRow[]> {
  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("user_id", userId)
    .order("starts_at", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createCalendarEvent(
  userId: string,
  input: CalendarEventCreateInput,
): Promise<CalendarEventRow> {
  assertValidTimestamp(input.starts_at, "Start");
  assertRange(input.starts_at, input.ends_at);

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      user_id: userId,
      title: normalizeTitle(input.title),
      notes: input.notes ?? null,
      starts_at: input.starts_at,
      ends_at: input.ends_at ?? null,
      all_day: input.all_day ?? false,
      location: input.location ?? null,
      reminders: sanitizeItemReminders(input.reminders),
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Event could not be created.");
  return data;
}

export async function updateCalendarEvent(
  userId: string,
  eventId: string,
  patch: CalendarEventUpdateInput,
): Promise<CalendarEventRow> {
  const update: CalendarEventUpdate = {};

  if (patch.title !== undefined) update.title = normalizeTitle(patch.title);
  if (patch.notes !== undefined) update.notes = patch.notes;
  if (patch.starts_at !== undefined) {
    assertValidTimestamp(patch.starts_at, "Start");
    update.starts_at = patch.starts_at;
  }
  if (patch.ends_at !== undefined) update.ends_at = patch.ends_at;
  if (patch.all_day !== undefined) update.all_day = patch.all_day;
  if (patch.location !== undefined) update.location = patch.location;
  if (patch.reminders !== undefined) update.reminders = sanitizeItemReminders(patch.reminders);

  if (patch.starts_at !== undefined && patch.ends_at) {
    assertRange(patch.starts_at, patch.ends_at);
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .update(update)
    .eq("id", eventId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Event not found or could not be updated.");
  return data;
}

export async function deleteCalendarEvent(userId: string, eventId: string): Promise<void> {
  const { data, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Event not found or already deleted.");
}
