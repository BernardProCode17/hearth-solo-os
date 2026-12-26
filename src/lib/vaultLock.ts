import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

import {
  EMPTY_VAULT_LOCK_SETTINGS,
  formatPinHash,
  LEGACY_VAULT_LOCK_STORAGE_PREFIX,
  getVaultLockStorageKey,
  parsePinHash,
  parseVaultLockSettings,
  serializeVaultLockSettings,
  type VaultLockSettings,
} from "@/lib/vaultLockRules";

/**
 * Runtime side of the Vault & ID Card lock (v1.10.0, Batch 4): AsyncStorage
 * persistence (device-local, per user), salted PIN hashing, and the optional
 * biometric shortcut via `expo-local-authentication`.
 *
 * The PIN is always required to turn the lock on — biometrics is a fast
 * unlock on devices that support and have enrolled it. Web and devices
 * without biometrics fall back to the PIN.
 */

const SALT_BYTES = 16;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function randomHex(byteCount: number): string {
  try {
    const bytes = Crypto.getRandomBytes(byteCount);
    return bytesToHex(bytes);
  } catch {
    // Extremely defensive fallback (still unique enough for a device salt).
    let output = "";
    while (output.length < byteCount * 2) {
      output += Math.floor(Math.random() * 0xffffffff)
        .toString(16)
        .padStart(8, "0");
    }
    return output.slice(0, byteCount * 2);
  }
}

/** 32-bit FNV-1a (used only when crypto.subtle is unavailable on insecure web). */
function fnv1a32(input: string, seed: number): string {
  let hash = seed >>> 0;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function fallbackDigest(input: string): string {
  return `${fnv1a32(input, 0x811c9dc5)}${fnv1a32(input.split("").reverse().join(""), 0x01000193)}`;
}

async function sha256Digest(input: string): Promise<string | null> {
  try {
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);
    return typeof digest === "string" && digest.length > 0 ? digest.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** Create the stored salt + salted hash for a new PIN. */
export async function createPinCredentials(
  pin: string,
): Promise<{ pinHash: string; pinSalt: string }> {
  const pinSalt = randomHex(SALT_BYTES);
  const input = `${pinSalt}:${pin}`;
  const sha = await sha256Digest(input);
  const pinHash = sha ? formatPinHash("sha256", sha) : formatPinHash("fnv1a", fallbackDigest(input));
  return { pinHash, pinSalt };
}

/** Verify a PIN against the stored salted hash (algorithm taken from the hash prefix). */
export async function verifyPin(pin: string, settings: VaultLockSettings): Promise<boolean> {
  const parsed = parsePinHash(settings.pinHash);
  if (!parsed || !settings.pinSalt) return false;
  const input = `${settings.pinSalt}:${pin}`;
  if (parsed.algorithm === "sha256") {
    const sha = await sha256Digest(input);
    return sha !== null && sha === parsed.digest;
  }
  return fallbackDigest(input) === parsed.digest;
}

export async function loadVaultLockSettings(userId: string): Promise<VaultLockSettings> {
  try {
    const raw = await AsyncStorage.getItem(getVaultLockStorageKey(userId));
    if (raw) return parseVaultLockSettings(raw);
    // v1.12.0 rename: read the legacy Hearth key once and migrate it.
    const legacyKey = `${LEGACY_VAULT_LOCK_STORAGE_PREFIX}${userId.trim()}`;
    const legacy = await AsyncStorage.getItem(legacyKey);
    if (legacy) {
      void AsyncStorage.setItem(getVaultLockStorageKey(userId), legacy).catch(() => undefined);
      void AsyncStorage.removeItem(legacyKey).catch(() => undefined);
    }
    return parseVaultLockSettings(legacy);
  } catch {
    return { ...EMPTY_VAULT_LOCK_SETTINGS };
  }
}

export async function saveVaultLockSettings(
  userId: string,
  settings: VaultLockSettings,
): Promise<void> {
  await AsyncStorage.setItem(getVaultLockStorageKey(userId), serializeVaultLockSettings(settings));
}

export async function clearVaultLockSettings(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(getVaultLockStorageKey(userId));
    await AsyncStorage.removeItem(`${LEGACY_VAULT_LOCK_STORAGE_PREFIX}${userId.trim()}`);
  } catch {
    // Best effort: a failed clear leaves the old lock record in place.
  }
}

export interface BiometricSupport {
  available: boolean;
  /** Short label for the unlock button ("Face unlock", "Fingerprint", "Biometrics"). */
  label: string;
}

/** Biometric availability for this device (always unavailable on web). */
export async function getBiometricSupport(): Promise<BiometricSupport> {
  if (Platform.OS === "web") return { available: false, label: "Biometrics" };
  try {
    const [hasHardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    if (!hasHardware || !enrolled) return { available: false, label: "Biometrics" };
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const facial = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const fingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const label =
      facial && !fingerprint ? "Face unlock" : fingerprint && !facial ? "Fingerprint" : "Biometrics";
    return { available: true, label };
  } catch {
    return { available: false, label: "Biometrics" };
  }
}

export interface BiometricAuthResult {
  ok: boolean;
  canceled: boolean;
  error: string | null;
}

/** Prompt the OS biometric check (no device-passcode fallback — the app PIN covers it). */
export async function authenticateWithBiometrics(promptMessage: string): Promise<BiometricAuthResult> {
  if (Platform.OS === "web") {
    return { ok: false, canceled: false, error: "Biometrics aren't available in a browser." };
  }
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: "Use PIN",
      disableDeviceFallback: true,
    });
    if (result.success) return { ok: true, canceled: false, error: null };
    const canceled =
      result.error === "user_cancel" ||
      result.error === "app_cancel" ||
      result.error === "system_cancel" ||
      result.error === "user_fallback";
    return {
      ok: false,
      canceled,
      error: canceled ? null : "Couldn't verify with biometrics. Use your PIN instead.",
    };
  } catch {
    return {
      ok: false,
      canceled: false,
      error: "Couldn't start biometric unlock. Use your PIN instead.",
    };
  }
}
