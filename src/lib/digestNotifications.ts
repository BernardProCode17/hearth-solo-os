import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { DEFAULT_DIGEST_HOUR } from "@/lib/digestRules";

/**
 * Device-local daily digest notifications: AsyncStorage prefs (per user),
 * permission helpers, and one-shot scheduling through expo-notifications.
 * Web is intentionally unsupported (returns false/no-op).
 *
 * v1.14.1 (Android delivery fix): local notifications run on every iOS/Android
 * build including Expo Go (only remote push was removed from Expo Go in SDK 53),
 * the foreground handler asks for an alert + sound, the Android channel is
 * created with HIGH importance, and the scheduled content uses the default
 * sound — `shouldPlaySound: false` + a DEFAULT channel suppressed the heads-up
 * alert on Android.
 */

export const DIGEST_NOTIFICATIONS_SUPPORTED = Platform.OS === "ios" || Platform.OS === "android";
/**
 * v1.14.1: new channel id. Android locks a channel's importance after it is
 * created, so the HIGH-importance channel needs a fresh id (the old
 * "daily-digest" channel was created with DEFAULT importance).
 */
export const DIGEST_CHANNEL_ID = "daily-digest-v2";
export const DIGEST_CHANNEL_NAME = "Daily digest";
const SCHEDULING_UNAVAILABLE_NOTICE =
  "Scheduled notifications aren't available in this build. Your preference is saved.";

const PREFS_PREFIX = "keepwell:digest:v1:";
/** Pre-rename (Hearth) prefix - read once as a fallback, then migrated. */
const LEGACY_PREFS_PREFIX = "hearth:digest:v1:";

/** No Expo Go block: local notifications are supported in Expo Go. */
export const DIGEST_SCHEDULING_AVAILABLE = DIGEST_NOTIFICATIONS_SUPPORTED;

export class DigestSchedulingUnavailableError extends Error {
  constructor(message: string = SCHEDULING_UNAVAILABLE_NOTICE) {
    super(message);
    this.name = "DigestSchedulingUnavailableError";
  }
}

export function isDigestSchedulingUnavailableError(
  error: unknown,
): error is DigestSchedulingUnavailableError {
  return error instanceof DigestSchedulingUnavailableError;
}

function toSchedulingUnavailableError(error: unknown): DigestSchedulingUnavailableError {
  if (error instanceof DigestSchedulingUnavailableError) return error;
  return new DigestSchedulingUnavailableError(SCHEDULING_UNAVAILABLE_NOTICE);
}

export interface DigestPrefs {
  enabled: boolean;
  scheduledId: string | null;
  lastScheduledKey: string | null;
  /** Local hour (0–23) the morning reminder fires (default 9). Device-local only. */
  digestHour: number;
}

export interface DigestNotificationInput {
  title: string;
  body: string;
  date: Date;
}

const DEFAULT_PREFS: DigestPrefs = {
  enabled: false,
  scheduledId: null,
  lastScheduledKey: null,
  digestHour: DEFAULT_DIGEST_HOUR,
};

/** Clamp a reminder hour to a whole 0–23 value (falls back to the default). */
export function clampDigestHour(hour: unknown, fallback: number = DEFAULT_DIGEST_HOUR): number {
  const value = typeof hour === "number" ? hour : Number(hour);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(23, Math.max(0, Math.round(value)));
}

if (DIGEST_NOTIFICATIONS_SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // v1.14.1: `shouldShowAlert` + `shouldPlaySound: true` are required for
      // Android to show the drop-down alert (expo-notifications: "setting
      // shouldPlaySound: false will result in the drop-down notification alert
      // not showing, no matter what the priority is").
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function readDigestPrefs(userId: string): Promise<DigestPrefs> {
  try {
    let raw = await AsyncStorage.getItem(`${PREFS_PREFIX}${userId}`);
    if (!raw) {
      // v1.12.0 rename: read the legacy Hearth key once and migrate it.
      const legacy = await AsyncStorage.getItem(`${LEGACY_PREFS_PREFIX}${userId}`);
      if (legacy) {
        raw = legacy;
        void AsyncStorage.setItem(`${PREFS_PREFIX}${userId}`, legacy).catch(() => undefined);
        void AsyncStorage.removeItem(`${LEGACY_PREFS_PREFIX}${userId}`).catch(() => undefined);
      }
    }
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<DigestPrefs>;
    return {
      enabled: parsed.enabled === true,
      scheduledId: typeof parsed.scheduledId === "string" ? parsed.scheduledId : null,
      lastScheduledKey:
        typeof parsed.lastScheduledKey === "string" ? parsed.lastScheduledKey : null,
      digestHour: clampDigestHour(parsed.digestHour),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function writeDigestPrefs(userId: string, prefs: DigestPrefs): Promise<void> {
  await AsyncStorage.setItem(`${PREFS_PREFIX}${userId}`, JSON.stringify(prefs));
}

export async function getDigestPermissionGranted(): Promise<boolean> {
  if (!DIGEST_SCHEDULING_AVAILABLE) return false;
  try {
    const permissions = await Notifications.getPermissionsAsync();
    return permissions.granted === true;
  } catch {
    return false;
  }
}

/** Prompt for notification permission when needed; resolves to granted status. */
export async function requestDigestPermission(): Promise<boolean> {
  if (!DIGEST_SCHEDULING_AVAILABLE) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted === true) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted === true;
  } catch {
    return false;
  }
}

export async function cancelScheduledDigest(identifier: string | null | undefined): Promise<void> {
  if (!DIGEST_SCHEDULING_AVAILABLE || !identifier) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Stale/missing identifiers are harmless — the notification is already gone.
  }
}

function getValidatedChannelId(): string {
  const channelId = typeof DIGEST_CHANNEL_ID === "string" ? DIGEST_CHANNEL_ID.trim() : "";
  if (channelId.length === 0) {
    throw new DigestSchedulingUnavailableError("Notification channel ID is missing.");
  }
  return channelId;
}

async function ensureDigestChannel(channelId: string): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    // Only defined, valid channel properties — no vibrationPattern/sound/lightColor keys.
    // v1.14.1: HIGH importance so the notification pops up (heads-up) with sound.
    await Notifications.setNotificationChannelAsync(channelId, {
      name: DIGEST_CHANNEL_NAME,
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch (error) {
    throw toSchedulingUnavailableError(error);
  }
}

/** Schedule a single one-shot local notification (returns its identifier). */
export async function scheduleDigestNotification(input: DigestNotificationInput): Promise<string> {
  if (!DIGEST_NOTIFICATIONS_SUPPORTED) {
    throw new DigestSchedulingUnavailableError(
      "Notifications are only available in the Keepwell OS mobile app.",
    );
  }
  const channelId = Platform.OS === "android" ? getValidatedChannelId() : undefined;
  if (channelId) await ensureDigestChannel(channelId);

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        // v1.14.1: default sound (was false) so Android/iOS play the alert.
        sound: "default",
        data: { kind: "daily-digest" },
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

/**
 * QA helper (v1.14.1): schedule a one-shot test notification a few seconds from
 * now so delivery can be verified on a device without waiting for a reminder or
 * the daily digest. Requests permission and ensures the Android HIGH-importance
 * channel first; the `DATE` trigger mirrors the real digest / reminder path.
 */
export async function sendTestNotification(delaySeconds = 5): Promise<string> {
  if (!DIGEST_NOTIFICATIONS_SUPPORTED) {
    throw new DigestSchedulingUnavailableError(
      "Notifications are only available in the Keepwell OS mobile app.",
    );
  }
  const granted = await requestDigestPermission();
  if (!granted) {
    throw new Error(
      "Notifications are off for Keepwell OS. Allow them in device settings, then try again.",
    );
  }
  const seconds = Math.max(1, Math.min(60, Math.round(delaySeconds)));
  const channelId = Platform.OS === "android" ? getValidatedChannelId() : undefined;
  if (channelId) await ensureDigestChannel(channelId);
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Keepwell OS test",
        body: `Test notification — this should appear in ${seconds} seconds.`,
        sound: "default",
        data: { kind: "test-notification" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + seconds * 1000),
        ...(channelId ? { channelId } : {}),
      },
    });
  } catch (error) {
    throw toSchedulingUnavailableError(error);
  }
}

export function getDigestErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not update the daily digest. Please try again.";
}
