/**
 * Pure rules for the Settings -> App settings "Check for updates" button
 * (v1.14.0): statuses, honest user-facing copy, and tone. Zero runtime
 * dependencies so it can be verified with Node.
 */

export type UpdateCheckStatus =
  | "up_to_date"
  | "update_available"
  | "ready_to_reload"
  | "unavailable"
  | "error";

export type UpdateStatusTone = "success" | "neutral" | "error";

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
}

/** Shown whenever OTA checks can't run (Expo Go, dev, web, unconfigured, old builds). */
export const UPDATE_UNAVAILABLE_MESSAGE = "Update checks run in installed store builds.";

export const UPDATE_CHECKING_MESSAGE = "Checking for updates…";

export const UPDATE_ERROR_MESSAGE =
  "Couldn't check for updates. Check your connection and try again.";

/** Message for each update-check status. `version` is KEEPWELL_APP_VERSION. */
export function getUpdateStatusMessage(status: UpdateCheckStatus, version: string): string {
  switch (status) {
    case "up_to_date":
      return `You're up to date — v${version}.`;
    case "update_available":
      return "Update available — downloading…";
    case "ready_to_reload":
      return "Update downloaded — reload to apply it.";
    case "unavailable":
      return UPDATE_UNAVAILABLE_MESSAGE;
    case "error":
      return UPDATE_ERROR_MESSAGE;
    default:
      return UPDATE_UNAVAILABLE_MESSAGE;
  }
}

export function getUpdateStatusTone(status: UpdateCheckStatus): UpdateStatusTone {
  if (status === "up_to_date" || status === "ready_to_reload") return "success";
  if (status === "error") return "error";
  return "neutral";
}

/** True only when a downloaded OTA update is waiting for a reload. */
export function shouldOfferReload(status: UpdateCheckStatus): boolean {
  return status === "ready_to_reload";
}
