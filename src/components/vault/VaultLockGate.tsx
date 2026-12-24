import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Card, InlineError } from "@/components/ui";
import { useThemeColors } from "@/context/ThemeContext";
import { useVaultLock } from "@/context/VaultLockContext";
import { cn } from "@/lib/cn";
import {
  PIN_MAX_LENGTH,
  getPinPolicyHint,
  getVaultLockScopeCopy,
  validatePinEntry,
  type VaultLockScope,
} from "@/lib/vaultLockRules";

export type VaultLockGateProps = {
  scope: VaultLockScope;
};

/**
 * Vault & ID Card lock gate (v1.10.0, Batch 4): shown instead of the screen
 * content while the lock is on and the current visit is not unlocked. Prompts
 * biometrics first when enabled + available (iOS Face ID / Android
 * fingerprint), and always offers the app PIN — the fallback on web and on
 * devices without biometrics.
 */
export function VaultLockGate({ scope }: VaultLockGateProps) {
  const colors = useThemeColors();
  const {
    biometricEnabled,
    biometricAvailable,
    biometricLabel,
    unlockWithBiometric,
    unlockWithPin,
  } = useVaultLock();
  const copy = getVaultLockScopeCopy(scope);
  const biometricReady = biometricEnabled && biometricAvailable;

  const [pinOpen, setPinOpen] = useState(!biometricReady);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const promptBiometric = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const unlocked = await unlockWithBiometric();
      if (!unlocked) setPinOpen(true);
    } finally {
      setBusy(false);
    }
  };

  // Offer biometrics right away when the user turned it on for this device.
  useEffect(() => {
    if (biometricReady) void promptBiometric();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePinSubmit = async () => {
    if (busy) return;
    const validated = validatePinEntry(pin);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await unlockWithPin(validated.payload.pin);
      if (!result.ok) {
        setError(result.error ?? "That PIN didn't match.");
        setPin("");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Card className="items-center py-7">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft">
          <Ionicons name="lock-closed-outline" size={26} color={colors.primary} />
        </View>
        <Text className="mt-4 font-inter-semibold text-lg text-text-primary">{copy.title}</Text>
        <Text className="mt-1 px-4 text-center font-inter-regular text-sm text-text-secondary">
          {copy.subtitle}
        </Text>

        {biometricReady ? (
          <Pressable
            onPress={() => void promptBiometric()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`${copy.unlockLabel} with ${biometricLabel}`}
            className={cn(
              "mt-5 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
              busy && "opacity-60",
            )}
          >
            <Ionicons name="finger-print-outline" size={18} color={colors.surface} />
            <Text className="ml-1.5 font-inter-semibold text-base text-white">
              {busy ? "Unlocking…" : `Unlock with ${biometricLabel}`}
            </Text>
          </Pressable>
        ) : null}

        {pinOpen || !biometricReady ? (
          <View className="mt-5 w-full">
            <Text className="text-center font-inter-regular text-xs text-text-secondary">
              {copy.pinLabel}
            </Text>
            <TextInput
              value={pin}
              onChangeText={(value) => {
                setPin(value.replace(/[^0-9]/g, "").slice(0, PIN_MAX_LENGTH));
                setError(null);
              }}
              placeholder="••••"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={PIN_MAX_LENGTH}
              editable={!busy}
              accessibilityLabel="PIN"
              textAlign="center"
              autoFocus={!biometricReady}
              className="mt-2 rounded-xl border border-border bg-surface-secondary px-3 py-3 font-inter-semibold text-xl tracking-[6px] text-text-primary"
            />
            <Pressable
              onPress={() => void handlePinSubmit()}
              disabled={busy || pin.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Unlock with PIN"
              className={cn(
                "mt-3 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                (busy || pin.length === 0) && "opacity-60",
              )}
            >
              {busy ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">{copy.unlockLabel}</Text>
              )}
            </Pressable>
            <Text className="mt-2 text-center font-inter-regular text-[11px] text-text-secondary">
              {getPinPolicyHint()}
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => setPinOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Use PIN instead"
            className="mt-3 rounded-full border border-border-strong bg-surface px-4 py-1.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-sm text-text-secondary">Use PIN instead</Text>
          </Pressable>
        )}

        {error ? <InlineError message={error} className="mt-3 w-full" /> : null}

        <Text className="mt-4 px-3 text-center font-inter-regular text-[11px] text-text-secondary">
          This lock is for this device only. Forgot your PIN? Sign out and sign back in to turn the
          lock off, then set a new PIN.
        </Text>
      </Card>
    </View>
  );
}

export type VaultLockNowButtonProps = {
  scope: VaultLockScope;
  className?: string;
};

/** Small "Lock now" pill shown while a locked screen is unlocked for this visit. */
export function VaultLockNowButton({ scope, className }: VaultLockNowButtonProps) {
  const colors = useThemeColors();
  const { enabled, unlocked, lock } = useVaultLock();
  if (!enabled || !unlocked) return null;
  return (
    <Pressable
      onPress={lock}
      accessibilityRole="button"
      accessibilityLabel={`Lock ${scope === "vault" ? "Vault" : "ID Cards"} now`}
      className={cn(
        "flex-row items-center rounded-full border border-border-strong bg-surface px-3 py-1 active:opacity-80",
        className,
      )}
    >
      <Ionicons name="lock-closed-outline" size={13} color={colors.textSecondary} />
      <Text className="ml-1 font-inter-semibold text-xs text-text-secondary">Lock now</Text>
    </Pressable>
  );
}
