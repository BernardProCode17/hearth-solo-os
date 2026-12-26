import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import {
  cancelScheduledDigest,
  getDigestPermissionGranted,
  requestDigestPermission,
} from "@/lib/digestNotifications";

/**
 * Device-local per-item date reminder notifications (v1.8.1): scheduled-
 * notification map (per user), permission helpers, and one-shot scheduling
 * through expo-notifications for the reminders stored on Tasks and Calendar
 * events (`tasks.reminders` / `calendar_events.reminders`, migration 021).
 * Mirrors `digestNotifications.ts`: web is a no-op. The notification handler is
 * already installed by `digestNotifications`.
 *
 * v1.14.1 (Android delivery fix): the Android channel is created with HIGH
 * importance under a fresh id ("date-reminders-v2" — Android locks a channel's
 * importance after first creation), the content uses the default sound, and the
 * Expo Go block is gone (local notifications work in Expo Go).
 */

export const REMINDER_NOTIFICATIONS_SUPPORTED = Platform.OS === "ios" || Platform.OS === "android";
export const REMINDER_CHANNEL_ID = "date-reminders-v2";
export const REMINDER_CHANNEL_NAME = "Date reminders";
const SCHEDULING_UNAVAILABLE_NOTICE =
  "Scheduled reminders aren't available in this build. Your reminders are saved.";
export const REMINDER_SCHEDULING_AVAILABLE = REMINDER_NOTIFICATIONS_SUPPORTED;

const MAP_PREFIX = "keepwell:reminders:map:v1:";
/** v1.7.0 global prefs (enabled / lead / itemKeys) — removed in v1.8.1. */
const LEGACY_PREFS_PREFIX = "hearth:reminders:prefs:v1:";
/** Pre-rename (Hearth) schedule map prefix - read once as a fallback, then migrated. */
const LEGACY_MAP_PREFIX = "hearth:reminders:map:v1:";

export class ReminderSchedulingUnavailableError extends Error {
  constructor(message: string = SCHEDULING_UNAVAILABLE_NOTICE) {
    super(message);
    this.name = "ReminderSchedulingUnavailableError";
  }
}

export function isReminderSchedulingUnavailableError(
  error: unknown,
): error is ReminderSchedulingUnavailableError {
  return error instanceof ReminderSchedulingUnavailableError;
}

function toSchedulingUnavailableError(error: unknown): ReminderSchedulingUnavailableError {
  if (error instanceof ReminderSchedulingUnavailableError) return error;
  return new ReminderSchedulingUnavailableError(SCHEDULING_UNAVAILABLE_NOTICE);
}

export interface ScheduledReminderRecord {
  notificationId: string;
  signature: string;
  triggerAtIso: string;
}

export type ReminderScheduleMap = Record<string, ScheduledReminderRecord>;

export interface ReminderNotificationInput {
  title: string;
  body: string;
  date: Date;
}

/**
 * Remove the v1.7.0 global reminder prefs key (`enabled` / `lead` / `itemKeys`)
 * if it still exists from an older build. v1.8.1 reminders live on the items.
 */
export async function clearLegacyReminderPrefs(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${LEGACY_PREFS_PREFIX}${userId}`);
  } catch {
    // Best-effort cleanup only.
  }
}

export async function readReminderMap(userId: string): Promise<ReminderScheduleMap> {
  try {
    let raw = await AsyncStorage.getItem(`${MAP_PREFIX}${userId}`);
    if (!raw) {
      // v1.12.0 rename: read the legacy Hearth key once and migrate it.
      const legacy = await AsyncStorage.getItem(`${LEGACY_MAP_PREFIX}${userId}`);
      if (legacy) {
        raw = legacy;
        void AsyncStorage.setItem(`${MAP_PREFIX}${userId}`, legacy).catch(() => undefined);
        void AsyncStorage.removeItem(`${LEGACY_MAP_PREFIX}${userId}`).catch(() => undefined);
      }
    }
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const map: ReminderScheduleMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const record = value as Partial<ScheduledReminderRecord>;
      if (
        typeof record.notificationId === "string" &&
        typeof record.signature === "string" &&
        typeof record.triggerAtIso === "string"
      ) {
        map[key] = {
          notificationId: record.notificationId,
          signature: record.signature,
          triggerAtIso: record.triggerAtIso,
        };
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function writeReminderMap(userId: string, map: ReminderScheduleMap): Promise<void> {
  await AsyncStorage.setItem(`${MAP_PREFIX}${userId}`, JSON.stringify(map));
}

export async function getReminderPermissionGranted(): Promise<boolean> {
  if (!REMINDER_SCHEDULING_AVAILABLE) return false;
  return getDigestPermissionGranted();
}

export async function requestReminderPermission(): Promise<boolean> {
  if (!REMINDER_SCHEDULING_AVAILABLE) return false;
  return requestDigestPermission();
}

export async function cancelReminderNotification(
  identifier: string | null | undefined,
): Promise<void> {
  if (!REMINDER_SCHEDULING_AVAILABLE || !identifier) return;
  await cancelScheduledDigest(identifier);
}

async function ensureReminderChannel(channelId: string): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    // Only defined, valid channel properties — no vibrationPattern/sound keys.
    // v1.14.1: HIGH importance so reminders pop up (heads-up) with sound.
    await Notifications.setNotificationChannelAsync(channelId, {
      name: REMINDER_CHANNEL_NAME,
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch (error) {
    throw toSchedulingUnavailableError(error);
  }
}

/** Schedule a single one-shot local reminder (returns its identifier). */
export async function scheduleReminderNotification(
  input: ReminderNotificationInput,
): Promise<string> {
  if (!REMINDER_NOTIFICATIONS_SUPPORTED) {
    throw new ReminderSchedulingUnavailableError(
      "Reminders are only available in the Keepwell OS mobile app.",
    );
  }
  if (!REMINDER_SCHEDULING_AVAILABLE) {
    throw new ReminderSchedulingUnavailableError(SCHEDULING_UNAVAILABLE_NOTICE);
  }

  const channelId = Platform.OS === "android" ? REMINDER_CHANNEL_ID : undefined;
  if (channelId) await ensureReminderChannel(channelId);

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        // v1.14.1: default sound (was false) so Android/iOS play the alert.
        sound: "default",
        data: { kind: "date-reminder" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: input.date,
        ...(channelId ? { channelId } : {}),
      },
    });
  } catch (error) {
    throw toSchedulingUnavailableError(error);
  }
}

export function getReminderErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not update date reminders. Please try again.";
}
