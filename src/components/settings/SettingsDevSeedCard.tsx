import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Card } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import { buildDevSeedSelection, seedDevSampleData } from "@/lib/devSeed";
import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

/**
 * v1.6.1 (QA batch 1) — DEV-ONLY sample data card.
 *
 * Onboarding no longer auto-seeds starter tasks/supplies. This card lets a
 * developer insert the sample catalog into the signed-in account on demand.
 * `app/settings/index.tsx` only renders it when `__DEV__` is true, and
 * `seedDevSampleData` itself throws outside `__DEV__` — release/preview builds
 * never insert sample rows.
 */
export function SettingsDevSeedCard() {
  const { user } = useAuth();
  const { profile: homeProfile } = useOnboarding();
  const { refresh: refreshTasks } = useTasks();
  const { refresh: refreshConsumables } = useConsumables();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!__DEV__ || !user) return null;

  const handleSeed = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const inserted = await seedDevSampleData(user.id, buildDevSeedSelection(homeProfile));
      await Promise.all([refreshTasks(), refreshConsumables()]);
      setResult(
        inserted.tasks === 0 && inserted.consumables === 0
          ? "Sample data already present — nothing new was added."
          : `Added ${inserted.tasks} sample ${inserted.tasks === 1 ? "task" : "tasks"} and ${inserted.consumables} ${inserted.consumables === 1 ? "supply" : "supplies"}.`,
      );
    } catch (seedError) {
      setError(seedError instanceof Error ? seedError.message : "Could not insert sample data.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-3">
      <View className="flex-row items-center">
        <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-warning-soft">
          <Ionicons name="construct-outline" size={18} color={keepwellTokens.colors.warning} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-sm text-text-primary">
            Dev tools — Sample data
          </Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            Adds the starter task + supply catalog to this account. Development builds only —
            never inserted automatically.
          </Text>
        </View>
      </View>

      {error ? (
        <Text className="mt-2 font-inter-medium text-xs text-error">{error}</Text>
      ) : null}
      {result ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{result}</Text>
      ) : null}

      <Pressable
        onPress={() => void handleSeed()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Insert sample data"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80",
          busy && "opacity-70",
        )}
      >
        {busy ? (
          <ActivityIndicator color={keepwellTokens.colors.primary} />
        ) : (
          <>
            <Ionicons name="flask-outline" size={16} color={keepwellTokens.colors.primary} />
            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
              Insert sample data
            </Text>
          </>
        )}
      </Pressable>
    </Card>
  );
}
