import { supabase } from "@/lib/supabase";
import {
  buildStarterSeedPlan,
  computeMissingStarterRows,
  type OnboardingSelection,
} from "@/lib/onboardingSeedPlan";
import type { HomeProfileRow, HomeType, LaundrySetup } from "@/types/contracts";

/**
 * v1.6.1 (QA batch 1) — DEV-ONLY sample data seeder.
 *
 * Onboarding no longer inserts starter tasks/supplies for new accounts or real
 * builds. This module keeps the sample catalog (`onboardingSeedPlan.ts`)
 * reachable from the Settings "Dev tools" card (`SettingsDevSeedCard`) only.
 * Both the caller (rendered behind `__DEV__`) and this function guard on
 * `__DEV__`, which Expo inlines to `false` in release/preview bundles — so a
 * real user's Supabase data can never receive sample rows.
 *
 * Duplicate-seed safety (dev only): the pure planner dedupes titles/names,
 * each run diffs against existing rows and only inserts what is missing, and
 * migration `002_seed_idempotency.sql` unique indexes turn a concurrent
 * conflict (23505) into a re-diff instead of duplicates.
 */

const MAX_SEED_ATTEMPTS = 3;
const DUPLICATE_KEY_CODE = "23505";

type SeedReadKeys = {
  taskTitles: string[];
  consumableNames: string[];
};

export interface DevSeedResult {
  tasks: number;
  consumables: number;
}

function isHomeType(value: string | null | undefined): value is HomeType {
  return (
    value === "apartment" ||
    value === "condo" ||
    value === "house" ||
    value === "townhouse" ||
    value === "other"
  );
}

function isLaundrySetup(value: string | null | undefined): value is LaundrySetup {
  return (
    value === "in_unit" ||
    value === "in_building" ||
    value === "shared_laundromat" ||
    value === "none"
  );
}

/** Selection derived from the existing home_profile (safe defaults when unset). */
export function buildDevSeedSelection(profile: HomeProfileRow | null): OnboardingSelection {
  const homeType = isHomeType(profile?.home_type) ? profile.home_type : "apartment";
  const laundrySetup = isLaundrySetup(profile?.laundry_setup) ? profile.laundry_setup : "in_unit";
  const hasPets = Boolean(profile?.has_pets);
  return {
    homeType,
    laundrySetup,
    hasPets,
    pets: hasPets ? (profile?.pets ?? []) : [],
  };
}

async function readExistingSeedKeys(userId: string): Promise<SeedReadKeys> {
  const [taskResult, consumableResult] = await Promise.all([
    supabase.from("tasks").select("title").eq("user_id", userId).eq("is_seeded", true),
    supabase.from("consumables").select("name").eq("user_id", userId),
  ]);

  if (taskResult.error) throw taskResult.error;
  if (consumableResult.error) throw consumableResult.error;

  return {
    taskTitles: (taskResult.data ?? []).map((row) => row.title),
    consumableNames: (consumableResult.data ?? []).map((row) => row.name),
  };
}

/** Insert any missing starter tasks/supplies for a signed-in user (DEV ONLY). */
export async function seedDevSampleData(
  userId: string,
  selection: OnboardingSelection,
): Promise<DevSeedResult> {
  if (!__DEV__) {
    throw new Error("Sample data is only available in development builds.");
  }

  const plan = buildStarterSeedPlan(selection);
  let insertedTasks = 0;
  let insertedConsumables = 0;
  let lastDuplicateError: { message: string } | null = null;

  for (let attempt = 0; attempt < MAX_SEED_ATTEMPTS; attempt += 1) {
    const existing = await readExistingSeedKeys(userId);
    const diff = computeMissingStarterRows(
      plan,
      existing.taskTitles,
      existing.consumableNames,
    );

    if (diff.tasks.length === 0 && diff.consumables.length === 0) {
      return { tasks: insertedTasks, consumables: insertedConsumables };
    }

    const insertErrors: Array<{ code?: string | null; message: string }> = [];

    if (diff.tasks.length > 0) {
      const { error } = await supabase.from("tasks").insert(
        diff.tasks.map((task) => ({ user_id: userId, ...task })),
      );
      if (error) insertErrors.push(error);
      else insertedTasks += diff.tasks.length;
    }

    if (diff.consumables.length > 0) {
      const { error } = await supabase.from("consumables").insert(
        diff.consumables.map((item) => ({ user_id: userId, ...item })),
      );
      if (error) insertErrors.push(error);
      else insertedConsumables += diff.consumables.length;
    }

    if (insertErrors.length === 0) {
      return { tasks: insertedTasks, consumables: insertedConsumables };
    }

    if (!insertErrors.every((error) => error.code === DUPLICATE_KEY_CODE)) {
      throw insertErrors[0];
    }

    // Another in-flight run inserted some of the same rows; re-diff and insert
    // whatever is still missing on the next attempt.
    lastDuplicateError = { message: insertErrors[0]?.message ?? "Duplicate starter rows" };
  }

  const existing = await readExistingSeedKeys(userId);
  const remaining = computeMissingStarterRows(plan, existing.taskTitles, existing.consumableNames);
  if (remaining.tasks.length === 0 && remaining.consumables.length === 0) {
    return { tasks: insertedTasks, consumables: insertedConsumables };
  }

  throw lastDuplicateError ?? new Error("Sample data could not be inserted.");
}
