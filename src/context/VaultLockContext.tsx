import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import { useAuth } from "@/context/AuthContext";
import {
  authenticateWithBiometrics,
  clearVaultLockSettings,
  createPinCredentials,
  getBiometricSupport,
  loadVaultLockSettings,
  saveVaultLockSettings,
  verifyPin,
} from "@/lib/vaultLock";
import {
  EMPTY_VAULT_LOCK_SETTINGS,
  getAttemptsNotice,
  getLockoutRemainingMs,
  recordFailedAttempt,
  shouldRelockOnBackground,
  type VaultLockSettings,
} from "@/lib/vaultLockRules";

/**
 * Vault & ID Card lock provider (v1.10.0, Batch 4).
 *
 * The lock is per signed-in user and device-local (AsyncStorage). While locked,
 * the Vault and ID Cards screens render the lock gate instead of their content.
 * Unlocking only lasts for the current visit: leaving the screen or sending the
 * app to the background re-locks it. Signing out clears the device lock record,
 * so signing back in (full account auth) is the documented PIN-recovery path.
 */

export interface VaultLockContextValue {
  /** True once the stored lock settings have been read for the current user. */
  ready: boolean;
  enabled: boolean;
  biometricEnabled: boolean;
  biometricAvailable: boolean;
  biometricLabel: string;
  hasPin: boolean;
  unlocked: boolean;
  /** Wrong PIN cool-down end timestamp (ms) while locked out. */
  lockedUntil: number | null;
  /** Enable the lock with a new PIN (optionally turning on biometric unlock). */
  enableLock: (pin: string, useBiometric: boolean) => Promise<void>;
  /** Turn the lock off (requires the current PIN). */
  disableLock: (pin: string) => Promise<{ ok: boolean; error: string | null }>;
  /** Replace the PIN (requires the current PIN). */
  changePin: (currentPin: string, nextPin: string) => Promise<{ ok: boolean; error: string | null }>;
  /** Turn the biometric shortcut on/off (requires a PIN to be set). */
  setBiometricEnabled: (enabled: boolean) => Promise<void>;
  /** Biometric unlock (false when unavailable, disabled, or cancelled/failed). */
  unlockWithBiometric: () => Promise<boolean>;
  /** PIN unlock with attempt tracking + cool-down. */
  unlockWithPin: (pin: string) => Promise<{ ok: boolean; error: string | null }>;
  /** Lock immediately (also used when the screen loses focus). */
  lock: () => void;
}

const VaultLockContext = createContext<VaultLockContextValue | undefined>(undefined);

export function VaultLockProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [settings, setSettings] = useState<VaultLockSettings>({ ...EMPTY_VAULT_LOCK_SETTINGS });
  const [ready, setReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("Biometrics");
  const previousUserIdRef = useRef<string | null>(null);

  // Load lock settings + biometric support whenever the signed-in user changes.
  useEffect(() => {
    let active = true;
    const previousUserId = previousUserIdRef.current;
    previousUserIdRef.current = userId;

    setReady(false);
    setUnlocked(false);
    setAttempts(0);
    setLockedUntil(null);

    if (!userId) {
      setSettings({ ...EMPTY_VAULT_LOCK_SETTINGS });
      setBiometricAvailable(false);
      setReady(true);
      // Signing out clears the device lock record (documented PIN recovery).
      if (previousUserId && previousUserId !== userId) {
        void clearVaultLockSettings(previousUserId);
      }
      return () => {
        active = false;
      };
    }

    void (async () => {
      const [loaded, support] = await Promise.all([
        loadVaultLockSettings(userId),
        getBiometricSupport(),
      ]);
      if (!active) return;
      setSettings(loaded);
      setBiometricAvailable(support.available);
      setBiometricLabel(support.label);
      setUnlocked(!loaded.enabled);
      setReady(true);
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  // Re-lock when the app goes to the background.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (shouldRelockOnBackground(nextState)) {
        setUnlocked(false);
      }
    });
    return () => subscription.remove();
  }, []);

  const persist = useCallback(
    async (next: VaultLockSettings) => {
      if (!userId) return;
      setSettings(next);
      await saveVaultLockSettings(userId, next);
    },
    [userId],
  );

  const registerFailure = useCallback((): string => {
    const outcome = recordFailedAttempt(attempts);
    setAttempts(outcome.attempts);
    if (outcome.lockedUntil) setLockedUntil(outcome.lockedUntil);
    return getAttemptsNotice(outcome.attemptsLeft);
  }, [attempts]);

  const checkPin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error: string | null }> => {
      if (getLockoutRemainingMs(lockedUntil) > 0) {
        const seconds = Math.ceil(getLockoutRemainingMs(lockedUntil) / 1000);
        return { ok: false, error: `Too many tries. Wait ${seconds}s and try again.` };
      }
      const matched = await verifyPin(pin, settings);
      if (matched) {
        setAttempts(0);
        setLockedUntil(null);
        return { ok: true, error: null };
      }
      return { ok: false, error: registerFailure() };
    },
    [lockedUntil, settings, registerFailure],
  );

  const enableLock = useCallback(
    async (pin: string, useBiometric: boolean) => {
      if (!userId) return;
      const credentials = await createPinCredentials(pin);
      const next: VaultLockSettings = {
        enabled: true,
        biometricEnabled: useBiometric && biometricAvailable,
        pinHash: credentials.pinHash,
        pinSalt: credentials.pinSalt,
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
      setAttempts(0);
      setLockedUntil(null);
      setUnlocked(true);
    },
    [userId, biometricAvailable, persist],
  );

  const disableLock = useCallback(
    async (pin: string): Promise<{ ok: boolean; error: string | null }> => {
      if (!userId) return { ok: false, error: "Sign in to change the lock." };
      const check = await checkPin(pin);
      if (!check.ok) return check;
      await persist({ ...EMPTY_VAULT_LOCK_SETTINGS });
      await clearVaultLockSettings(userId);
      setUnlocked(true);
      return { ok: true, error: null };
    },
    [userId, checkPin, persist],
  );

  const changePin = useCallback(
    async (
      currentPin: string,
      nextPin: string,
    ): Promise<{ ok: boolean; error: string | null }> => {
      if (!userId) return { ok: false, error: "Sign in to change the PIN." };
      const check = await checkPin(currentPin);
      if (!check.ok) return check;
      const credentials = await createPinCredentials(nextPin);
      await persist({
        ...settings,
        pinHash: credentials.pinHash,
        pinSalt: credentials.pinSalt,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true, error: null };
    },
    [userId, checkPin, persist, settings],
  );

  const setBiometricEnabled = useCallback(
    async (nextEnabled: boolean) => {
      if (!settings.enabled) return;
      await persist({
        ...settings,
        biometricEnabled: nextEnabled && biometricAvailable,
        updatedAt: new Date().toISOString(),
      });
    },
    [settings, biometricAvailable, persist],
  );

  const unlockWithBiometric = useCallback(async (): Promise<boolean> => {
    if (!settings.enabled || !settings.biometricEnabled || !biometricAvailable) return false;
    const result = await authenticateWithBiometrics("Unlock your Vault");
    if (!result.ok) return false;
    setAttempts(0);
    setLockedUntil(null);
    setUnlocked(true);
    return true;
  }, [settings.enabled, settings.biometricEnabled, biometricAvailable]);

  const unlockWithPin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error: string | null }> => {
      if (!settings.enabled) {
        setUnlocked(true);
        return { ok: true, error: null };
      }
      const check = await checkPin(pin);
      if (check.ok) setUnlocked(true);
      return check;
    },
    [settings.enabled, checkPin],
  );

  const lock = useCallback(() => {
    setUnlocked(false);
  }, []);

  const value = useMemo<VaultLockContextValue>(
    () => ({
      ready,
      enabled: settings.enabled,
      biometricEnabled: settings.biometricEnabled,
      biometricAvailable,
      biometricLabel,
      hasPin: settings.pinHash !== null && settings.pinSalt !== null,
      unlocked,
      lockedUntil,
      enableLock,
      disableLock,
      changePin,
      setBiometricEnabled,
      unlockWithBiometric,
      unlockWithPin,
      lock,
    }),
    [
      ready,
      settings.enabled,
      settings.biometricEnabled,
      settings.pinHash,
      settings.pinSalt,
      biometricAvailable,
      biometricLabel,
      unlocked,
      lockedUntil,
      enableLock,
      disableLock,
      changePin,
      setBiometricEnabled,
      unlockWithBiometric,
      unlockWithPin,
      lock,
    ],
  );

  return <VaultLockContext.Provider value={value}>{children}</VaultLockContext.Provider>;
}

export function useVaultLock(): VaultLockContextValue {
  const context = useContext(VaultLockContext);
  if (!context) {
    throw new Error("useVaultLock must be used inside a VaultLockProvider.");
  }
  return context;
}
