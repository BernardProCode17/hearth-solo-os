import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { KeepwellMark } from "@/components/brand/KeepwellMark";
import { LegalLinksRows } from "@/components/settings/LegalLinksSection";
import { InlineError } from "@/components/ui";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import { KEEPWELL_APP_VERSION } from "@/lib/feedbackRules";
import { checkForAppUpdate, reloadToApplyUpdate } from "@/lib/updateCheck";
import {
  getUpdateStatusMessage,
  getUpdateStatusTone,
  shouldOfferReload,
  type UpdateCheckResult,
  type UpdateStatusTone,
} from "@/lib/updateRules";
import { keepwellTokens } from "@/theme/tokens";

const ABOUT_DESCRIPTION =
  "Your private household organizer for tasks, bills, home care, and records.";

const STATUS_TONE_TEXT_CLASS: Record<UpdateStatusTone, string> = {
  success: "text-success",
  neutral: "text-text-secondary",
  error: "text-error",
};

export type AboutKeepwellCardProps = {
  /** Extra wrapper classes (e.g. top spacing on the About screen). */
  className?: string;
};

/**
 * About Keepwell OS card (v1.14.0 → v1.14.1 → v1.14.2): the body of the
 * `/about` screen, reached from the **More → App** card's `About Keepwell OS`
 * row (between Feedback and Sign out). Brand mark, name (Keepwell OS · Solo
 * OS), version, one-line description, a "Check for updates" OTA check (honest
 * status in Expo Go / dev / web / unconfigured builds, reload prompt when an
 * update was downloaded) and the shared Privacy Policy / Terms of Service
 * rows. Intentionally **no** Email support row — support lives solely inside
 * Feedback (v1.14.1).
 */
export function AboutKeepwellCard({ className }: AboutKeepwellCardProps) {
  const colors = useThemeColors();
  const [checking, setChecking] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);

  const busy = checking || reloading;

  const handleCheck = async () => {
    if (busy) return;
    setChecking(true);
    setResult(null);
    try {
      setResult(await checkForAppUpdate());
    } finally {
      setChecking(false);
    }
  };

  const handleReload = async () => {
    if (busy) return;
    setReloading(true);
    await reloadToApplyUpdate();
    setReloading(false);
  };

  return (
    <View
      className={cn("rounded-2xl border border-border bg-surface p-4", className)}
      accessibilityLabel="About Keepwell OS"
    >
      <View className="flex-row items-center">
        <View className="h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface">
          <KeepwellMark size={28} tone="sage" />
        </View>
        <View className="ml-3 flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">
            Keepwell OS · Solo OS
          </Text>
          <Text className="mt-0.5 font-inter-medium text-xs text-text-secondary">
            v{KEEPWELL_APP_VERSION}
          </Text>
        </View>
      </View>

      <Text className="mt-2.5 font-inter-regular text-xs leading-5 text-text-secondary">
        {ABOUT_DESCRIPTION}
      </Text>

      <Pressable
        onPress={() => void handleCheck()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Check for updates"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
          busy && "opacity-60",
        )}
      >
        {checking ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <>
            <Ionicons name="cloud-download-outline" size={16} color={colors.primary} />
            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
              Check for updates
            </Text>
          </>
        )}
      </Pressable>

      {result && result.status === "error" ? (
        <InlineError
          message={getUpdateStatusMessage(result.status, KEEPWELL_APP_VERSION)}
          className="mt-2"
          actionLabel="Retry"
          onAction={() => void handleCheck()}
        />
      ) : null}

      {result && result.status !== "error" ? (
        <View className="mt-2">
          <Text
            className={cn(
              "font-inter-medium text-xs",
              STATUS_TONE_TEXT_CLASS[getUpdateStatusTone(result.status)],
            )}
          >
            {getUpdateStatusMessage(result.status, KEEPWELL_APP_VERSION)}
          </Text>
          {shouldOfferReload(result.status) ? (
            <View className="mt-2 flex-row gap-2">
              <Pressable
                onPress={() => void handleReload()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Reload now to apply the update"
                className={cn(
                  "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                  reloading && "opacity-70",
                )}
              >
                {reloading ? (
                  <ActivityIndicator size="small" color={keepwellTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-sm text-white">Reload now</Text>
                )}
              </Pressable>
              <Pressable
                onPress={() => setResult(null)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Reload later"
                className="flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-text-secondary">Later</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      <View className="mt-4 border-t border-border pt-1">
        <LegalLinksRows />
      </View>
    </View>
  );
}
