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

import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import { DEFAULT_DIGEST_HOUR, buildDailyDigestPlan } from "@/lib/digestRules";
import {
  DIGEST_NOTIFICATIONS_SUPPORTED,
  DIGEST_SCHEDULING_AVAILABLE,
  EXPO_GO_ANDROID_DIGEST_NOTICE,
  IS_EXPO_GO_ANDROID,
  cancelScheduledDigest,
  clampDigestHour,
  getDigestErrorMessage,
  getDigestPermissionGranted,
  isDigestSchedulingUnavailableError,
  readDigestPrefs,
  requestDigestPermission,
  scheduleDigestNotification,
  writeDigestPrefs,
} from "@/lib/digestNotifications";

export interface DigestContextValue {
  supported: boolean;
  /** False on Android Expo Go (native channel/scheduling is unavailable there). */
  schedulingAvailable: boolean;
  enabled: boolean;
  busy: boolean;
  error: string | null;
  /** Subtle info note when scheduling is unavailable (Expo Go Android or native failure). */
  infoNote: string | null;
  clearError: () => void;
  /** Scheduled local delivery time, or null when nothing needs attention. */
  nextDigestAt: Date | null;
  /** Morning reminder hour (0–23, device-local pref; default 9). */
  digestHour: number;
  setEnabled: (enabled: boolean) => Promise<void>;
  /** Save the morning reminder hour (device-local) and reschedule. */
  setDigestHour: (hour: number) => Promise<void>;
  refreshSchedule: () => void;
}

const DigestContext = createContext<DigestContextValue | undefined>(undefined);

/**
 * Anti-nag daily digest scheduler: opt-in, one one-shot local notification at
 * most, only when tasks/bills need attention, scheduled outside quiet hours.
 * Preferences live device-locally in AsyncStorage keyed by user id.
 */
export function DigestProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus, profile } = useOnboarding();
  const { tasks, loading: tasksLoading } = useTasks();
  const { bills, loading: budgetLoading } = useBudget();

  const supported = DIGEST_NOTIFICATIONS_SUPPORTED;
  const schedulingAvailable = DIGEST_SCHEDULING_AVAILABLE;
  const [enabled, setEnabledState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runtimeInfoNote, setRuntimeInfoNote] = useState<string | null>(null);
  const [nextDigestAt, setNextDigestAt] = useState<Date | null>(null);
  const [digestHour, setDigestHourState] = useState(DEFAULT_DIGEST_HOUR);
  const [syncToken, setSyncToken] = useState(0);
  const activeUserIdRef = useRef<string | null>(null);
  const generationRef = useRef(0);

  const ready = onboardingStatus === "complete" && user !== null;

  // Load prefs on user change; cancel a previous user's schedule on sign-out/switch.
  useEffect(() => {
    let active = true;
    const nextUserId = user?.id ?? null;
    const previousUserId = activeUserIdRef.current;

    if (previousUserId && previousUserId !== nextUserId) {
      void readDigestPrefs(previousUserId)
        .then(async (prefs) => {
          await cancelScheduledDigest(prefs.scheduledId);
          await writeDigestPrefs(previousUserId, {
            ...prefs,
            scheduledId: null,
            lastScheduledKey: null,
          });
        })
        .catch(() => undefined);
    }

    activeUserIdRef.current = nextUserId;
    setNextDigestAt(null);
    setError(null);
    setRuntimeInfoNote(null);

    if (!nextUserId || !supported) {
      setEnabledState(false);
      return () => {
        active = false;
      };
    }

    void readDigestPrefs(nextUserId)
      .then((prefs) => {
        if (!active) return;
        setEnabledState(prefs.enabled);
        setDigestHourState(prefs.digestHour);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [user?.id, supported]);

  // Recompute and resync the single scheduled digest whenever inputs change.
  useEffect(() => {
    if (!ready || !user || !enabled || !supported || !schedulingAvailable || tasksLoading || budgetLoading) {
      return;
    }

    let active = true;
    generationRef.current += 1;
    const generation = generationRef.current;

    const run = async () => {
      try {
        const prefs = await readDigestPrefs(user.id);
        if (!active || generation !== generationRef.current) return;

        const plan = buildDailyDigestPlan({
          tasks,
          bills,
          quietStart: profile?.quiet_hours_start ?? null,
          quietEnd: profile?.quiet_hours_end ?? null,
          digestHour: prefs.digestHour,
        });
        if (!active || generation !== generationRef.current) return;
        setNextDigestAt(plan.shouldNotify ? plan.nextDigestAt : null);

        const granted = await getDigestPermissionGranted();
        if (!active || generation !== generationRef.current) return;

        if (!granted) {
          await cancelScheduledDigest(prefs.scheduledId);
          await writeDigestPrefs(user.id, {
            ...prefs,
            scheduledId: null,
            lastScheduledKey: null,
          });
          if (active) {
            setRuntimeInfoNote(null);
            setError(
              "Notifications are off for Keepwell OS. Enable them in device settings to get the digest.",
            );
          }
          return;
        }

        if (!plan.shouldNotify || !plan.nextDigestAt) {
          await cancelScheduledDigest(prefs.scheduledId);
          await writeDigestPrefs(user.id, {
            ...prefs,
            scheduledId: null,
            lastScheduledKey: null,
          });
          if (active) {
            setRuntimeInfoNote(null);
            setError(null);
          }
          return;
        }

        await cancelScheduledDigest(prefs.scheduledId);
        if (!active || generation !== generationRef.current) return;
        const scheduledId = await scheduleDigestNotification({
          title: plan.title,
          body: plan.body,
          date: plan.nextDigestAt,
        });
        await writeDigestPrefs(user.id, {
          enabled: true,
          scheduledId,
          lastScheduledKey: plan.dedupeKey,
          digestHour: prefs.digestHour,
        });
        if (active) {
          setRuntimeInfoNote(null);
          setError(null);
        }
      } catch (scheduleError) {
        if (!active) return;
        if (isDigestSchedulingUnavailableError(scheduleError)) {
          // Keep the saved preference enabled and show a subtle note instead of a red banner.
          try {
            const existingPrefs = await readDigestPrefs(user.id);
            await writeDigestPrefs(user.id, {
              ...existingPrefs,
              enabled: true,
              scheduledId: null,
              lastScheduledKey: null,
            });
          } catch {
            // State remains enabled even if AsyncStorage cleanup fails.
          }
          if (active) {
            setRuntimeInfoNote(scheduleError.message);
            setError(null);
            setNextDigestAt(null);
          }
          return;
        }
        setError(getDigestErrorMessage(scheduleError));
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [
    ready,
    user,
    enabled,
    supported,
    schedulingAvailable,
    tasks,
    bills,
    tasksLoading,
    budgetLoading,
    profile?.quiet_hours_start,
    profile?.quiet_hours_end,
    syncToken,
  ]);

  const setEnabled = useCallback(
    async (next: boolean) => {
      if (!supported) {
        setError("Daily digest is available on iOS and Android.");
        return;
      }
      if (!user) {
        setError("Sign in to change notification settings.");
        return;
      }

      setBusy(true);
      setError(null);
      setRuntimeInfoNote(null);
      try {
        const prefs = await readDigestPrefs(user.id);
        if (!next) {
          await cancelScheduledDigest(prefs.scheduledId);
          await writeDigestPrefs(user.id, {
            ...prefs,
            enabled: false,
            scheduledId: null,
            lastScheduledKey: null,
          });
          setEnabledState(false);
          setNextDigestAt(null);
          setRuntimeInfoNote(null);
          return;
        }

        if (!schedulingAvailable) {
          // Android Expo Go: save the preference in state/AsyncStorage without touching native APIs.
          await writeDigestPrefs(user.id, {
            ...prefs,
            enabled: true,
            scheduledId: null,
            lastScheduledKey: null,
          });
          setEnabledState(true);
          setNextDigestAt(null);
          setRuntimeInfoNote(null);
          return;
        }

        const granted = await requestDigestPermission();
        if (!granted) {
          setError(
            "Notifications are off for Keepwell OS. Enable them in device settings to get the digest.",
          );
          return;
        }
        await writeDigestPrefs(user.id, { ...prefs, enabled: true });
        setEnabledState(true);
        setSyncToken((token) => token + 1);
      } catch (toggleError) {
        setError(getDigestErrorMessage(toggleError));
      } finally {
        setBusy(false);
      }
    },
    [supported, user, schedulingAvailable],
  );

  const setDigestHour = useCallback(
    async (hour: number) => {
      const nextHour = clampDigestHour(hour);
      setDigestHourState(nextHour);
      if (!user) return;
      try {
        const prefs = await readDigestPrefs(user.id);
        await writeDigestPrefs(user.id, { ...prefs, digestHour: nextHour });
        setSyncToken((token) => token + 1);
      } catch {
        // Keep the in-memory hour even if AsyncStorage fails.
      }
    },
    [user],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refreshSchedule = useCallback(() => {
    setSyncToken((token) => token + 1);
  }, []);

  const infoNote = !supported
    ? null
    : IS_EXPO_GO_ANDROID
      ? EXPO_GO_ANDROID_DIGEST_NOTICE
      : runtimeInfoNote;

  const value = useMemo<DigestContextValue>(
    () => ({
      supported,
      schedulingAvailable,
      enabled,
      busy,
      error,
      infoNote,
      clearError,
      nextDigestAt,
      digestHour,
      setEnabled,
      setDigestHour,
      refreshSchedule,
    }),
    [
      supported,
      schedulingAvailable,
      enabled,
      busy,
      error,
      infoNote,
      clearError,
      nextDigestAt,
      digestHour,
      setEnabled,
      setDigestHour,
      refreshSchedule,
    ],
  );

  return <DigestContext.Provider value={value}>{children}</DigestContext.Provider>;
}

export function useDigest(): DigestContextValue {
  const context = useContext(DigestContext);
  if (!context) {
    throw new Error("useDigest must be used within a DigestProvider");
  }
  return context;
}
