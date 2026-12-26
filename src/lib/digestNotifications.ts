import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { AppOwnership, ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { DEFAULT_DIGEST_HOUR } from "@/lib/digestRules";

/**
 * Device-local daily digest notifications: AsyncStorage prefs (per user),
 * permission helpers, and one-shot scheduling through expo-notifications.
 * Web is intentionally unsupported (returns false/no-op). Android Expo Go is
 * detected up front so preferences still save without touching the channel
 * manager that rejects with a native NullPointerException there.
 */

export const DIGEST_NOTIFICATIONS_SUPPORTED = Platform.OS === "ios" || Platform.OS === "android";
export const DIGEST_CHANNEL_ID = "daily-digest";
export const DIGEST_CHANNEL_NAME = "Daily digest";
export const EXPO_GO_ANDROID_DIGEST_NOTICE =
  "Scheduled notifications need a development build on Android Expo Go.";

const PREFS_PREFIX = "keepwell:digest:v1:";
/** Pre-rename (Hearth) prefix - read once as a fallback, then migrated. */
const LEGACY_PREFS_PREFIX = "hearth:digest:v1:";

function detectExpoGo(): boolean {
  try {
    const isStoreClient = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    if (!isStoreClient) return false;
    return Constants.appOwnership === AppOwnership.Expo || Constants.expoGoConfig != null;
  } catch {
    return false;
  }
}

export const IS_EXPO_GO = detectExpoGo();
export const IS_EXPO_GO_ANDROID = Platform.OS === "android" && IS_EXPO_GO;
/** Skip native notification calls on Android Expo Go (channel manager is unavailable). */
export const DIGEST_SCHEDULING_AVAILABLE = DIGEST_NOTIFICATIONS_SUPPORTED && !IS_EXPO_GO_ANDROID;

export class DigestSchedulingUnavailableError extends Error {
  constructor(message: string = EXPO_GO_ANDROID_DIGEST_NOTICE) {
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
  return new DigestSchedulingUnavailableError(
    IS_EXPO_GO_ANDROID
      ? EXPO_GO_ANDROID_DIGEST_NOTICE
      : "Scheduled notifications aren't available in this build. Your preference is saved.",
  );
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

if (DIGEST_SCHEDULING_AVAILABLE) {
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
    await Notifications.setNotificationChannelAsync(channelId, {
      name: DIGEST_CHANNEL_NAME,
      importance: Notifications.AndroidImportance.DEFAULT,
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
  if (!DIGEST_SCHEDULING_AVAILABLE) {
    throw new DigestSchedulingUnavailableError(
      IS_EXPO_GO_ANDROID
        ? EXPO_GO_ANDROID_DIGEST_NOTICE
        : "Scheduled notifications aren't available in this build. Your preference is saved.",
    );
  }

  const channelId = Platform.OS === "android" ? getValidatedChannelId() : undefined;
  if (channelId) await ensureDigestChannel(channelId);

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: false,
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

export function getDigestErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not update the daily digest. Please try again.";
}
