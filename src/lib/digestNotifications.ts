import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/**
 * Device-local daily digest notifications: AsyncStorage prefs (per user),
 * permission helpers, and one-shot scheduling through expo-notifications.
 * Web is intentionally unsupported (returns false/no-op).
 */

export const DIGEST_NOTIFICATIONS_SUPPORTED = Platform.OS === "ios" || Platform.OS === "android";
export const DIGEST_CHANNEL_ID = "daily-digest";

const PREFS_PREFIX = "hearth:digest:v1:";

export interface DigestPrefs {
  enabled: boolean;
  scheduledId: string | null;
  lastScheduledKey: string | null;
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
};

if (DIGEST_NOTIFICATIONS_SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function readDigestPrefs(userId: string): Promise<DigestPrefs> {
  try {
    const raw = await AsyncStorage.getItem(`${PREFS_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<DigestPrefs>;
    return {
      enabled: parsed.enabled === true,
      scheduledId: typeof parsed.scheduledId === "string" ? parsed.scheduledId : null,
      lastScheduledKey:
        typeof parsed.lastScheduledKey === "string" ? parsed.lastScheduledKey : null,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function writeDigestPrefs(userId: string, prefs: DigestPrefs): Promise<void> {
  await AsyncStorage.setItem(`${PREFS_PREFIX}${userId}`, JSON.stringify(prefs));
}

export async function getDigestPermissionGranted(): Promise<boolean> {
  if (!DIGEST_NOTIFICATIONS_SUPPORTED) return false;
  try {
    const permissions = await Notifications.getPermissionsAsync();
    return permissions.granted === true;
  } catch {
    return false;
  }
}

/** Prompt for notification permission when needed; resolves to granted status. */
export async function requestDigestPermission(): Promise<boolean> {
  if (!DIGEST_NOTIFICATIONS_SUPPORTED) return false;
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
  if (!DIGEST_NOTIFICATIONS_SUPPORTED || !identifier) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Stale/missing identifiers are harmless — the notification is already gone.
  }
}

async function ensureDigestChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(DIGEST_CHANNEL_ID, {
    name: "Daily digest",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Schedule a single one-shot local notification (returns its identifier). */
export async function scheduleDigestNotification(input: DigestNotificationInput): Promise<string> {
  if (!DIGEST_NOTIFICATIONS_SUPPORTED) {
    throw new Error("Notifications are only available in the Hearth mobile app.");
  }
  await ensureDigestChannel();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: input.title,
      body: input.body,
      sound: false,
      data: { kind: "daily-digest" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: input.date,
      channelId: Platform.OS === "android" ? DIGEST_CHANNEL_ID : undefined,
    },
  });
}

export function getDigestErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not update the daily digest. Please try again.";
}
