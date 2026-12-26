/**
 * Pure Vault & ID Card lock rules (v1.10.0, Batch 4).
 *
 * The lock is an app PIN (4–8 digits) stored as a salted hash in AsyncStorage
 * on this device, with an optional biometric shortcut (`expo-local-authentication`)
 * when the device supports and has enrolled it. Web and devices without
 * biometrics fall back to the PIN. Zero runtime dependencies so this file can
 * be executed directly with Node.
 */

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;
/** Wrong PIN entries allowed before a short cool-down. */
export const PIN_MAX_ATTEMPTS = 5;
/** Cool-down after too many wrong PIN entries (30 seconds). */
export const PIN_LOCKOUT_MS = 30_000;

export const VAULT_LOCK_STORAGE_PREFIX = "keepwell:vault-lock:v1:";
/** Pre-rename (Hearth) prefix - read once as a fallback, then migrated. */
export const LEGACY_VAULT_LOCK_STORAGE_PREFIX = "hearth:vault-lock:v1:";

export type VaultLockScope = "vault" | "ids";

export interface VaultLockSettings {
  enabled: boolean;
  biometricEnabled: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  updatedAt: string | null;
}

export const EMPTY_VAULT_LOCK_SETTINGS: VaultLockSettings = {
  enabled: false,
  biometricEnabled: false,
  pinHash: null,
  pinSalt: null,
  updatedAt: null,
};

export type PinValidationResult<T> = { ok: true; payload: T } | { ok: false; error: string };

export function isPinFormatValid(pin: string): boolean {
  return (
    typeof pin === "string" &&
    pin.length >= PIN_MIN_LENGTH &&
    pin.length <= PIN_MAX_LENGTH &&
    /^\d+$/.test(pin)
  );
}

/** Setup validation: 4–8 digits, digits only, both entries match. */
export function validatePinSetup(
  pin: string,
  confirm: string,
): PinValidationResult<{ pin: string }> {
  const trimmed = (pin ?? "").trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Choose a PIN to lock your Vault and ID Cards." };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Use numbers only for your PIN." };
  }
  if (trimmed.length < PIN_MIN_LENGTH) {
    return { ok: false, error: `Your PIN needs at least ${PIN_MIN_LENGTH} digits.` };
  }
  if (trimmed.length > PIN_MAX_LENGTH) {
    return { ok: false, error: `Keep your PIN to ${PIN_MAX_LENGTH} digits or fewer.` };
  }
  if (trimmed !== (confirm ?? "").trim()) {
    return { ok: false, error: "The two PIN entries don't match." };
  }
  return { ok: true, payload: { pin: trimmed } };
}

/** Unlock entry validation (keeps the message short while typing). */
export function validatePinEntry(pin: string): PinValidationResult<{ pin: string }> {
  const trimmed = (pin ?? "").trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Enter your PIN." };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Use numbers only for your PIN." };
  }
  if (!isPinFormatValid(trimmed)) {
    return {
      ok: false,
      error: `Your PIN is ${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} digits.`,
    };
  }
  return { ok: true, payload: { pin: trimmed } };
}

export function getPinPolicyHint(): string {
  return `${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} digits.`;
}

/** Track a wrong PIN entry: returns the new count, remaining tries, and cool-down. */
export function recordFailedAttempt(
  attempts: number,
  now: number = Date.now(),
): { attempts: number; attemptsLeft: number; lockedUntil: number | null } {
  const next = Math.max(0, Math.floor(attempts)) + 1;
  if (next >= PIN_MAX_ATTEMPTS) {
    return { attempts: next, attemptsLeft: 0, lockedUntil: now + PIN_LOCKOUT_MS };
  }
  return { attempts: next, attemptsLeft: PIN_MAX_ATTEMPTS - next, lockedUntil: null };
}

/** Milliseconds left in the cool-down (0 when not locked out). */
export function getLockoutRemainingMs(lockedUntil: number | null, now: number = Date.now()): number {
  if (!lockedUntil) return 0;
  return Math.max(0, lockedUntil - now);
}

export function getAttemptsNotice(attemptsLeft: number): string {
  if (attemptsLeft <= 0) return "Too many tries. Wait 30 seconds and try again.";
  if (attemptsLeft === 1) return "That PIN didn't match. 1 try left.";
  return `That PIN didn't match. ${attemptsLeft} tries left.`;
}

export function getVaultLockStorageKey(userId: string): string {
  return `${VAULT_LOCK_STORAGE_PREFIX}${userId.trim()}`;
}

/** Parse the stored JSON safely (falls back to an empty, unlocked record). */
export function parseVaultLockSettings(raw: string | null | undefined): VaultLockSettings {
  if (!raw) return { ...EMPTY_VAULT_LOCK_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<VaultLockSettings> | null;
    if (!parsed || typeof parsed !== "object") return { ...EMPTY_VAULT_LOCK_SETTINGS };
    const pinHash =
      typeof parsed.pinHash === "string" && parsed.pinHash.length > 0 ? parsed.pinHash : null;
    const pinSalt =
      typeof parsed.pinSalt === "string" && parsed.pinSalt.length > 0 ? parsed.pinSalt : null;
    const enabled = parsed.enabled === true && pinHash !== null && pinSalt !== null;
    return {
      enabled,
      biometricEnabled: enabled && parsed.biometricEnabled === true,
      pinHash,
      pinSalt,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return { ...EMPTY_VAULT_LOCK_SETTINGS };
  }
}

export function serializeVaultLockSettings(settings: VaultLockSettings): string {
  return JSON.stringify({
    enabled: settings.enabled,
    biometricEnabled: settings.biometricEnabled,
    pinHash: settings.pinHash,
    pinSalt: settings.pinSalt,
    updatedAt: settings.updatedAt,
  });
}

/** PIN hash algorithm prefix so the web fallback digest still verifies. */
export type PinHashAlgorithm = "sha256" | "fnv1a";

export function formatPinHash(algorithm: PinHashAlgorithm, digest: string): string {
  return `${algorithm}:${digest}`;
}

export function parsePinHash(value: string | null | undefined): {
  algorithm: PinHashAlgorithm;
  digest: string;
} | null {
  if (!value) return null;
  const separator = value.indexOf(":");
  if (separator <= 0) return null;
  const algorithm = value.slice(0, separator);
  const digest = value.slice(separator + 1);
  if (digest.length === 0) return null;
  if (algorithm !== "sha256" && algorithm !== "fnv1a") return null;
  return { algorithm, digest };
}

export function getVaultLockErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong with the lock. Please try again.";
}

export interface VaultLockScopeCopy {
  title: string;
  subtitle: string;
  unlockLabel: string;
  pinLabel: string;
  lockedNotice: string;
}

const SCOPE_COPY: Record<VaultLockScope, VaultLockScopeCopy> = {
  vault: {
    title: "Vault is locked",
    subtitle: "Unlock to see and open your private documents.",
    unlockLabel: "Unlock Vault",
    pinLabel: "Enter your PIN to open the Vault.",
    lockedNotice: "Vault is locked.",
  },
  ids: {
    title: "ID Cards are locked",
    subtitle: "Unlock to see card numbers and private scans.",
    unlockLabel: "Unlock ID Cards",
    pinLabel: "Enter your PIN to open ID Cards.",
    lockedNotice: "ID Cards are locked.",
  },
};

export function getVaultLockScopeCopy(scope: VaultLockScope): VaultLockScopeCopy {
  return SCOPE_COPY[scope];
}

/** Re-lock when the app goes to the background (active/inactive keep state). */
export function shouldRelockOnBackground(nextState: string): boolean {
  return nextState === "background";
}
