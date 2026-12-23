import { supabase } from "@/lib/supabase";
import type { JobPayload, ShiftPayload } from "@/lib/workRules";
import type {
  JobInsert,
  JobRow,
  JobUpdate,
  WorkShiftInsert,
  WorkShiftRow,
  WorkShiftUpdate,
} from "@/types/contracts";

/**
 * Work & Income Tracker data access (`jobs` + `work_shifts`, migration
 * `011_work_tracker.sql`). Every write is scoped by `user_id` and verified by
 * returning the written row; RLS enforces ownership server-side too.
 */

export type JobCreateInput = JobPayload;
export type JobUpdateInput = Partial<JobPayload>;
export type WorkShiftCreateInput = ShiftPayload;
export type WorkShiftUpdateInput = Partial<ShiftPayload>;

/** All jobs for a user (active + archived), oldest first. */
export async function fetchJobs(userId: string): Promise<JobRow[]> {
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

/** All logged shifts for a user, newest work date first. */
export async function fetchWorkShifts(userId: string): Promise<WorkShiftRow[]> {
  const { data, error } = await supabase
    .from("work_shifts")
    .select("*")
    .eq("user_id", userId)
    .order("work_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createJob(userId: string, input: JobCreateInput): Promise<JobRow> {
  const row: JobInsert = {
    user_id: userId,
    name: input.name,
    job_type: input.job_type,
    location: input.location,
    schedule_notes: input.schedule_notes,
    schedule_entries: input.schedule_entries,
    pay_type: input.pay_type,
    pay_rate: input.pay_rate,
    pay_frequency: input.pay_frequency,
    next_payday: input.next_payday,
    schedule_date: input.schedule_date,
    deductions_pct: input.deductions_pct,
    deductions_fixed: input.deductions_fixed,
    income_tax_pct: input.income_tax_pct,
    is_active: input.is_active,
  };

  const { data, error } = await supabase
    .from("jobs")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Job could not be created.");
  return data;
}

export async function updateJob(
  userId: string,
  jobId: string,
  patch: JobUpdateInput,
): Promise<JobRow> {
  const update: JobUpdate = {};

  if (patch.name !== undefined) update.name = patch.name;
  if (patch.job_type !== undefined) update.job_type = patch.job_type;
  if (patch.location !== undefined) update.location = patch.location;
  if (patch.schedule_notes !== undefined) update.schedule_notes = patch.schedule_notes;
  if (patch.schedule_entries !== undefined) update.schedule_entries = patch.schedule_entries;
  if (patch.pay_type !== undefined) update.pay_type = patch.pay_type;
  if (patch.pay_rate !== undefined) update.pay_rate = patch.pay_rate;
  if (patch.pay_frequency !== undefined) update.pay_frequency = patch.pay_frequency;
  if (patch.next_payday !== undefined) update.next_payday = patch.next_payday;
  if (patch.schedule_date !== undefined) update.schedule_date = patch.schedule_date;
  if (patch.deductions_pct !== undefined) update.deductions_pct = patch.deductions_pct;
  if (patch.deductions_fixed !== undefined) update.deductions_fixed = patch.deductions_fixed;
  if (patch.income_tax_pct !== undefined) update.income_tax_pct = patch.income_tax_pct;
  if (patch.is_active !== undefined) update.is_active = patch.is_active;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this job.");
  }

  const { data, error } = await supabase
    .from("jobs")
    .update(update)
    .eq("id", jobId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Job not found or could not be updated.");
  return data;
}

/** Archive (is_active = false) or restore (is_active = true) a job. */
export async function setJobActive(
  userId: string,
  jobId: string,
  isActive: boolean,
): Promise<JobRow> {
  return updateJob(userId, jobId, { is_active: isActive });
}

export async function createWorkShift(
  userId: string,
  input: WorkShiftCreateInput,
): Promise<WorkShiftRow> {
  const row: WorkShiftInsert = {
    user_id: userId,
    job_id: input.job_id,
    work_date: input.work_date,
    hours_worked: input.hours_worked,
    break_minutes: input.break_minutes,
    left_early: input.left_early,
    left_early_minutes: input.left_early_minutes,
    notes: input.notes,
  };

  const { data, error } = await supabase
    .from("work_shifts")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Shift could not be logged.");
  return data;
}

export async function updateWorkShift(
  userId: string,
  shiftId: string,
  patch: WorkShiftUpdateInput,
): Promise<WorkShiftRow> {
  const update: WorkShiftUpdate = {};

  if (patch.job_id !== undefined) update.job_id = patch.job_id;
  if (patch.work_date !== undefined) update.work_date = patch.work_date;
  if (patch.hours_worked !== undefined) update.hours_worked = patch.hours_worked;
  if (patch.break_minutes !== undefined) update.break_minutes = patch.break_minutes;
  if (patch.left_early !== undefined) update.left_early = patch.left_early;
  if (patch.left_early_minutes !== undefined) {
    update.left_early_minutes = patch.left_early_minutes;
  }
  if (patch.notes !== undefined) update.notes = patch.notes;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this shift.");
  }

  const { data, error } = await supabase
    .from("work_shifts")
    .update(update)
    .eq("id", shiftId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Shift not found or could not be updated.");
  return data;
}

export async function deleteWorkShift(userId: string, shiftId: string): Promise<void> {
  const { data, error } = await supabase
    .from("work_shifts")
    .delete()
    .eq("id", shiftId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Shift not found or already deleted.");
}
