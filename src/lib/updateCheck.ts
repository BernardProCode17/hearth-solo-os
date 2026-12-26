import { Platform } from "react-native";

import type { UpdateCheckResult } from "@/lib/updateRules";

/**
 * Runtime side of the Settings -> App settings "Check for updates" button
 * (v1.14.0).
 *
 * OTA checks only run in a production build that embeds `expo-updates` and is
 * configured with the EAS Update URL (app.json `updates` + `runtimeVersion`
 * and an EAS channel). Everywhere else — Expo Go, dev builds, web, a build
 * without update config, or builds predating v1.14.0 — `Updates.isEnabled` is
 * false (or the module is unavailable), and the caller shows the honest
 * "Update checks run in installed store builds." status. Nothing here throws.
 */

type ExpoUpdatesModule = typeof import("expo-updates");

async function loadUpdatesModule(): Promise<ExpoUpdatesModule | null> {
  if (Platform.OS === "web" || __DEV__) return null;
  try {
    return await import("expo-updates");
  } catch {
    return null;
  }
}

/**
 * Check for an available OTA update. When one exists it is downloaded; the
 * result is `ready_to_reload` so the UI can prompt for `reloadToApplyUpdate()`.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const Updates = await loadUpdatesModule();
  if (!Updates || !Updates.isEnabled) return { status: "unavailable" };

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return { status: "up_to_date" };

    const fetched = await Updates.fetchUpdateAsync();
    // isNew false means the update is already running / not launchable.
    if (!fetched.isNew) return { status: "up_to_date" };

    return { status: "ready_to_reload" };
  } catch {
    return { status: "error" };
  }
}

/** Apply the downloaded update (guarded — the update also applies on next launch). */
export async function reloadToApplyUpdate(): Promise<void> {
  const Updates = await loadUpdatesModule();
  if (!Updates || !Updates.isEnabled) return;
  try {
    await Updates.reloadAsync();
  } catch {
    // The downloaded update is applied on the next launch anyway.
  }
}
