import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { router } from "expo-router";

import { Card, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useCalendarData } from "@/context/CalendarDataContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useContacts } from "@/context/ContactsContext";
import { useDocuments } from "@/context/DocumentsContext";
import { useIdCards } from "@/context/IdCardsContext";
import { useNotes } from "@/context/NotesContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useSafety } from "@/context/SafetyContext";
import { useTasks } from "@/context/TasksContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";

/** Cloud Sync card: signed-in account, manual refresh of every data context. */
export function SettingsCloudSyncCard() {
  const { user } = useAuth();
  const { refresh: refreshOnboarding } = useOnboarding();
  const { refresh: refreshTasks } = useTasks();
  const { refresh: refreshBudget } = useBudget();
  const { refresh: refreshCalendar } = useCalendarData();
  const { refresh: refreshNotes } = useNotes();
  const { refresh: refreshConsumables } = useConsumables();
  const { refresh: refreshDocuments } = useDocuments();
  const { refresh: refreshSafety } = useSafety();
  const { refresh: refreshWork } = useWork();
  const { refresh: refreshRenterCare } = useRenterCare();
  const { refresh: refreshVehicles } = useVehicles();
  const { refresh: refreshIdCards } = useIdCards();
  const { refresh: refreshContacts } = useContacts();

  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSync = async () => {
    if (syncing || !user) return;
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const results = await Promise.all([
        refreshOnboarding(),
        refreshTasks(),
        refreshBudget(),
        refreshCalendar(),
        refreshNotes(),
        refreshConsumables(),
        refreshDocuments(),
        refreshSafety(),
        refreshWork(),
        refreshRenterCare(),
        refreshVehicles(),
        refreshIdCards(),
        refreshContacts(),
      ]);
      if (results.every((succeeded) => succeeded)) {
        setNotice("Synced just now.");
      } else {
        setError("Some data could not be refreshed.");
      }
    } catch {
      setError("Some data could not be refreshed.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card className="mt-4">
      <Text className="font-inter-semibold text-base text-text-primary">Cloud Sync</Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Your data lives in your Supabase account and syncs when you are online.
      </Text>
      <View className="mt-3">
        <Text className="font-inter-medium text-xs text-text-secondary">Signed in as</Text>
        <Text className="mt-0.5 font-inter-semibold text-sm text-text-primary" numberOfLines={1}>
          {user?.email ?? "Not signed in"}
        </Text>
      </View>
      <Pressable
        onPress={() => void handleSync()}
        disabled={syncing || !user}
        accessibilityRole="button"
        accessibilityLabel="Sync now"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
          (syncing || !user) && "opacity-60",
        )}
      >
        {syncing ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : (
          <Text className="font-inter-semibold text-sm text-primary">Sync now</Text>
        )}
      </Pressable>
      {notice ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{notice}</Text>
      ) : null}
      {error ? <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} /> : null}
    </Card>
  );
}

/** Sign Out card with inline two-step confirmation. */
export function SettingsSignOutCard() {
  const { user, signOut } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    try {
      const authError = await signOut();
      if (authError) {
        setError(authError.message || "Could not sign out. Please try again.");
        return;
      }
      setConfirming(false);
      router.replace("/sign-in");
    } catch (signOutError) {
      setError(
        signOutError instanceof Error && signOutError.message
          ? signOutError.message
          : "Could not sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Card className="mt-4">
      <Text className="font-inter-semibold text-base text-text-primary">Sign Out</Text>
      {!user ? (
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          You are not signed in.
        </Text>
      ) : !confirming ? (
        <>
          <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
            Sign out of your Hearth account on this device. Your data stays safely in the cloud.
          </Text>
          <Pressable
            onPress={() => setConfirming(true)}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            className="mt-3 items-center justify-center rounded-xl border border-error bg-surface px-4 py-2.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-sm text-error">Sign Out</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text className="mt-2 font-inter-medium text-sm text-text-primary">
            Sign out of Hearth?
          </Text>
          <View className="mt-3 flex-row gap-2">
            <Pressable
              onPress={() => setConfirming(false)}
              disabled={signingOut}
              accessibilityRole="button"
              accessibilityLabel="Cancel sign out"
              className="flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-secondary">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSignOut()}
              disabled={signingOut}
              accessibilityRole="button"
              accessibilityLabel="Confirm sign out"
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl bg-error px-4 py-2.5 active:opacity-80",
                signingOut && "opacity-70",
              )}
            >
              {signingOut ? (
                <ActivityIndicator size="small" color={hearthTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-sm text-white">Sign Out</Text>
              )}
            </Pressable>
          </View>
        </>
      )}
      {error ? <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} /> : null}
    </Card>
  );
}
