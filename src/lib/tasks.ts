import { supabase } from "@/lib/supabase";
import { sanitizeItemReminders } from "@/lib/itemReminderRules";
import { getCompletionTransition } from "@/lib/taskRules";
import type {
  EnergyLevel,
  IsoDate,
  IsoTime,
  ItemReminder,
  TaskRecurrence,
  TaskRow,
  TaskUpdate,
} from "@/types/contracts";

/**
 * Tasks Engine data access: CRUD for `tasks` plus completion toggling that
 * writes `task_logs` and advances recurring due dates.
 * Every write is scoped by `user_id` and verifies the affected row.
 * v1.8.1: `reminders` (ItemReminder[], migration 021) is sanitised on write.
 */

export interface TaskCreateInput {
  title: string;
  notes?: string | null;
  energy_level?: EnergyLevel;
  recurrence?: TaskRecurrence;
  due_date?: IsoDate | null;
  due_time?: IsoTime | null;
  category?: string | null;
  reminders?: ItemReminder[];
}

export type TaskUpdateInput = Partial<TaskCreateInput>;

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Task title is required.");
  }
  return trimmed;
}

/** All tasks for a user, ordered by due date (undated last) then title. */
export async function fetchTasks(userId: string): Promise<TaskRow[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("title", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

/** Create a user task (`is_seeded: false`); seeded tasks are only created by onboarding. */
export async function createTask(userId: string, input: TaskCreateInput): Promise<TaskRow> {
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: userId,
      title: normalizeTitle(input.title),
      notes: input.notes ?? null,
      energy_level: input.energy_level ?? "medium",
      recurrence: input.recurrence ?? "none",
      due_date: input.due_date ?? null,
      due_time: input.due_time ?? null,
      completed: false,
      completed_at: null,
      category: input.category ?? null,
      reminders: sanitizeItemReminders(input.reminders),
      is_seeded: false,
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Task could not be created.");
  return data;
}

/** Patch only the provided fields; throws when the task is missing/not owned. */
export async function updateTask(
  userId: string,
  taskId: string,
  patch: TaskUpdateInput,
): Promise<TaskRow> {
  const update: TaskUpdate = {};

  if (patch.title !== undefined) update.title = normalizeTitle(patch.title);
  if (patch.notes !== undefined) update.notes = patch.notes;
  if (patch.energy_level !== undefined) update.energy_level = patch.energy_level;
  if (patch.recurrence !== undefined) update.recurrence = patch.recurrence;
  if (patch.due_date !== undefined) update.due_date = patch.due_date;
  if (patch.due_time !== undefined) update.due_time = patch.due_time;
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.reminders !== undefined) update.reminders = sanitizeItemReminders(patch.reminders);

  const { data, error } = await supabase
    .from("tasks")
    .update(update)
    .eq("id", taskId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Task not found or could not be updated.");
  return data;
}

/** Delete a task owned by the user; `task_logs` cascade via FK. */
export async function deleteTask(userId: string, taskId: string): Promise<void> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Task not found or already deleted.");
}

/**
 * Toggle completion:
 * - inserts a `task_logs` entry when completing an occurrence
 * - non-recurring: marks completed (toggle back clears without logging)
 * - recurring: advances `due_date` and stays incomplete for the next cycle
 *
 * The log insert happens first; if the task update fails the inserted log is
 * removed (best effort) so completion history stays in sync with the task.
 */
export async function toggleTaskCompletion(task: TaskRow, now: Date = new Date()): Promise<TaskRow> {
  const transition = getCompletionTransition(task, now);
  let insertedLogId: string | null = null;

  if (transition.log) {
    const { data: logRow, error: logError } = await supabase
      .from("task_logs")
      .insert({
        user_id: task.user_id,
        task_id: task.id,
        completed_at: transition.log.completed_at,
        energy_level: transition.log.energy_level,
        note: transition.log.note,
      })
      .select("id")
      .maybeSingle();

    if (logError) throw logError;
    insertedLogId = logRow?.id ?? null;
  }

  const { data: updated, error: updateError } = await supabase
    .from("tasks")
    .update(transition.taskUpdate)
    .eq("id", task.id)
    .eq("user_id", task.user_id)
    .select("*")
    .maybeSingle();

  if (updateError || !updated) {
    if (insertedLogId) {
      await supabase
        .from("task_logs")
        .delete()
        .eq("id", insertedLogId)
        .eq("user_id", task.user_id);
    }
    throw updateError ?? new Error("Task could not be updated.");
  }

  return updated;
}

/** Normalize unknown thrown values into a user-facing task message. */
export function getTaskErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating your tasks. Please try again.";
}
