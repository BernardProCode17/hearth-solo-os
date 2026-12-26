import { createBill, fetchBills } from "@/lib/bills";
import { supabase } from "@/lib/supabase";
import type { OnboardingSelection } from "@/lib/onboardingSeedPlan";
import type {
  OnboardingPreferencesPayload,
  OnboardingProfilePatch,
  OnboardingTransportPayload,
} from "@/lib/onboardingRules";
import { buildHomeProfilePatch, type HomePreferencesPatch } from "@/lib/settingsRules";
import type { HomeProfileRow, ProfileUpdate } from "@/types/contracts";

/**
 * Onboarding data access: persist `home_profile` + the profile patch and an
 * optional, explicitly entered first bill.
 *
 * v1.6.1 (QA batch 1): starter sample data (tasks / supplies) is NO LONGER
 * inserted automatically for new accounts or real builds — a real user's
 * Supabase data starts empty apart from what they type into the wizard. The
 * sample catalog (`onboardingSeedPlan.ts`) is only reachable through the
 * `__DEV__`-only `seedDevSampleData` helper in `src/lib/devSeed.ts`.
 */

/** Read the current user's `home_profile` row (null when not provisioned yet). */
export async function fetchHomeProfile(userId: string): Promise<HomeProfileRow | null> {
  const { data, error } = await supabase
    .from("home_profile")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export interface CompleteOnboardingOptions {
  /**
   * Vehicles & transport answer (v1.3.1) written to `profiles.has_transport` /
   * `profiles.transport_types` (migration 014). Omitted → profiles untouched.
   */
  transport?: OnboardingTransportPayload;
  /**
   * v1.6.0 — existing `profiles` columns from the five-step wizard
   * (preferred_name, city_label, region_code, country_code, current_funds).
   * Written in the same row-verified `profiles` update as transport. Never
   * writes `full_name` (emails / PDF exports keep the full name).
   */
  profilePatch?: OnboardingProfilePatch;
  /**
   * v1.6.0 — optional single recurring bill from the money step, inserted into
   * `budget_bills` (monthly, unpaid). Skipped when a bill with the same name
   * (case-insensitive) already exists, so a retried finish never duplicates.
   */
  bill?: { name: string; amount: number; due_day: number | null } | null;
}

/** Insert the onboarding bill once (no duplicate when the same name exists). */
async function insertOnboardingBill(
  userId: string,
  bill: { name: string; amount: number; due_day: number | null },
): Promise<void> {
  const target = bill.name.trim().toLowerCase();
  if (target.length === 0) return;
  const existing = await fetchBills(userId);
  if (existing.some((row) => row.name.trim().toLowerCase() === target)) return;
  await createBill(userId, {
    name: bill.name,
    amount: bill.amount,
    due_day: bill.due_day,
    recurrence: "monthly",
  });
}

/**
 * Persist the onboarding wizard selection (no sample data is inserted).
 * `onboarding_completed` is set last so a failed step leaves onboarding
 * re-runnable; every step is safe to retry. Optional `preferences` (Routine +
 * Budget/Quiet Hours steps) are written in the same `home_profile` upsert;
 * values map to existing columns only. `options.transport` writes the
 * Vehicles & transport answer to `profiles`. Replay mode passes no bill.
 */
export async function completeOnboarding(
  userId: string,
  selection: OnboardingSelection,
  preferences?: OnboardingPreferencesPayload,
  options: CompleteOnboardingOptions = {},
): Promise<void> {
  const { error: profileError } = await supabase.from("home_profile").upsert(
    {
      user_id: userId,
      home_type: selection.homeType,
      laundry_setup: selection.laundrySetup,
      has_pets: selection.hasPets,
      pets: selection.hasPets ? selection.pets : [],
      ...(preferences
        ? {
            monthly_income: preferences.monthly_income,
            quiet_hours_start: preferences.quiet_hours_start,
            quiet_hours_end: preferences.quiet_hours_end,
          }
        : {}),
    },
    { onConflict: "user_id" },
  );

  if (profileError) throw profileError;

  const profileUpdate: ProfileUpdate = {};
  if (options.transport) {
    const hasTransport = Boolean(options.transport.has_transport);
    profileUpdate.has_transport = hasTransport;
    profileUpdate.transport_types = hasTransport ? options.transport.transport_types : [];
  }
  if (options.profilePatch) {
    const patch = options.profilePatch;
    if (patch.preferred_name !== undefined) profileUpdate.preferred_name = patch.preferred_name;
    if (patch.city_label !== undefined) profileUpdate.city_label = patch.city_label;
    if (patch.region_code !== undefined) profileUpdate.region_code = patch.region_code;
    if (patch.country_code !== undefined) profileUpdate.country_code = patch.country_code;
    if (patch.current_funds !== undefined) profileUpdate.current_funds = patch.current_funds;
    if (patch.language_code !== undefined) profileUpdate.language_code = patch.language_code;
  }

  if (Object.keys(profileUpdate).length > 0) {
    const { data: profileUpdated, error: profileUpdateError } = await supabase
      .from("profiles")
      .update(profileUpdate)
      .eq("user_id", userId)
      .select("user_id, has_transport")
      .maybeSingle();

    if (profileUpdateError) throw profileUpdateError;
    if (!profileUpdated) {
      throw new Error("Your home setup was saved but your profile details could not be saved.");
    }
  }

  if (options.bill) {
    await insertOnboardingBill(userId, options.bill);
  }

  const { data: updated, error: completeError } = await supabase
    .from("home_profile")
    .update({ onboarding_completed: true })
    .eq("user_id", userId)
    .select("user_id, onboarding_completed")
    .maybeSingle();

  if (completeError) throw completeError;
  if (!updated || updated.onboarding_completed !== true) {
    throw new Error("Your home setup was saved but could not be finalized. Please try again.");
  }
}

/** Persist the monthly budget income (CAD) on `home_profile` and return the row. */
export async function updateMonthlyIncome(
  userId: string,
  monthlyIncome: number,
): Promise<HomeProfileRow> {
  if (!Number.isFinite(monthlyIncome) || monthlyIncome < 0) {
    throw new Error("Income must be a number of 0 or more.");
  }
  const rounded = Math.round(monthlyIncome * 100) / 100;

  const { data, error } = await supabase
    .from("home_profile")
    .update({ monthly_income: rounded })
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Home profile not found or income could not be saved.");
  return data;
}

/**
 * Persist a validated `home_profile` preferences patch (home type, laundry,
 * pets flag, quiet hours, default energy, week start) and return the row.
 */
export async function updateHomeProfile(
  userId: string,
  patch: HomePreferencesPatch,
): Promise<HomeProfileRow> {
  const validated = buildHomeProfilePatch(patch);
  if (!validated.ok) throw new Error(validated.error);

  const { data, error } = await supabase
    .from("home_profile")
    .update(validated.payload)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Home profile not found or settings could not be saved.");
  return data;
}

/**
 * Toggle whether the household has pets (`home_profile.has_pets`). Gates the
 * Pet care section on the Safety & ICE Card and its PDF export.
 */
export async function updateHasPets(userId: string, hasPets: boolean): Promise<HomeProfileRow> {
  if (typeof hasPets !== "boolean") {
    throw new Error("Pet setting must be true or false.");
  }
  return updateHomeProfile(userId, { has_pets: hasPets });
}

/** Normalize unknown thrown values into a user-facing message. */
export function getOnboardingErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while saving your setup. Please try again.";
}
