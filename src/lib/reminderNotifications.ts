import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import {
  IS_EXPO_GO_ANDROID,
  cancelScheduledDigest,
  getDigestPermissionGranted,
  requestDigestPermission,
} from "@/lib/digestNotifications";
import { REMINDER_DEFAULT_LEAD, isReminderLeadKey, type ReminderLeadKey } from "@/lib/reminderRules";

export { IS_EXPO_GO_ANDROID };

/**
 * Device-local date reminder notifications (v1.7.0): AsyncStorage prefs +
 * scheduled-notification map (per user), permission helpers, and one-shot
 * scheduling through expo-notifications. Mirrors `digestNotifications.ts`:
 * web is a no-op and Android Expo Go skips native scheduling (preferences
 * still save). The notification handler is already installed by
 * `digestNotifications` when scheduling is available.
 */

export const REMINDER_NOTIFICATIONS_SUPPORTED = Platform.OS === "ios" || Platform.OS === "android";
export const REMINDER_CHANNEL_ID = "date-reminders";
export const REMINDER_CHANNEL_NAME = "Date reminders";
export const EXPO_GO_ANDROID_REMINDER_NOTICE =
  "Scheduled reminders need a development build on Android Expo Go.";
export const REMINDER_SCHEDULING_AVAILABLE =
  REMINDER_NOTIFICATIONS_SUPPORTED && !IS_EXPO_GO_ANDROID;

const PREFS_PREFIX = "hearth:reminders:prefs:v1:";
const MAP_PREFIX = "hearth:reminders:map:v1:";

export class ReminderSchedulingUnavailableError extends Error {
  constructor(message: string = EXPO_GO_ANDROID_REMINDER_NOTICE) {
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
  return new ReminderSchedulingUnavailableError(
    IS_EXPO_GO_ANDROID
      ? EXPO_GO_ANDROID_REMINDER_NOTICE
      : "Scheduled reminders aren't available in this build. Your preference is saved.",
  );
}

export interface ReminderPrefs {
  /** Master switch for date reminders. */
  enabled: boolean;
  /** How early reminders fire (off / 1h / 1d / 1w). */
  lead: ReminderLeadKey;
  /** Reminder keys the user turned on (bells in the Calendar agenda). */
  itemKeys: string[];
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

const DEFAULT_PREFS: ReminderPrefs = {
  enabled: false,
  lead: REMINDER_DEFAULT_LEAD,
  itemKeys: [],
};

/** Sanitize stored reminder prefs (unknown lead falls back to the default). */
export function sanitizeReminderPrefs(value: unknown): ReminderPrefs {
  if (!value || typeof value !== "object") return { ...DEFAULT_PREFS };
  const raw = value as Partial<ReminderPrefs>;
  const keys = Array.isArray(raw.itemKeys)
    ? Array.from(
        new Set(
          raw.itemKeys.filter((key): key is string => typeof key === "string" && key.length > 0),
        ),
      )
    : [];
  return {
    enabled: raw.enabled === true,
    lead: isReminderLeadKey(raw.lead) ? raw.lead : REMINDER_DEFAULT_LEAD,
    itemKeys: keys,
  };
}

export async function readReminderPrefs(userId: string): Promise<ReminderPrefs> {
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_PREFS };
    return sanitizeReminderPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function writeReminderPrefs(userId: string, prefs: ReminderPrefs): Promise<void> {
  await AsyncStorage.setItem(`${PREFS_PREFIX}${userId}`, JSON.stringify(prefs));
}

export async function readReminderMap(userId: string): Promise<ReminderScheduleMap> {
  try {
    const raw = await AsyncStorage.getItem(`${MAP_PREFIX}${userId}`);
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
    await Notifications.setNotificationChannelAsync(channelId, {
      name: REMINDER_CHANNEL_NAME,
      importance: Notifications.AndroidImportance.DEFAULT,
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
      "Reminders are only available in the Hearth mobile app.",
    );
  }
  if (!REMINDER_SCHEDULING_AVAILABLE) {
    throw new ReminderSchedulingUnavailableError(
      IS_EXPO_GO_ANDROID
        ? EXPO_GO_ANDROID_REMINDER_NOTICE
        : "Scheduled reminders aren't available in this build. Your preference is saved.",
    );
  }

  const channelId = Platform.OS === "android" ? REMINDER_CHANNEL_ID : undefined;
  if (channelId) await ensureReminderChannel(channelId);

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: false,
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
