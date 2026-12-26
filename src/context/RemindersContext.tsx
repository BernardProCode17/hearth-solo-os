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
import { useCalendarData } from "@/context/CalendarDataContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import { buildItemReminderPlan, diffReminderPlan } from "@/lib/itemReminderRules";
import {
  EXPO_GO_ANDROID_REMINDER_NOTICE,
  IS_EXPO_GO_ANDROID,
  REMINDER_NOTIFICATIONS_SUPPORTED,
  REMINDER_SCHEDULING_AVAILABLE,
  cancelReminderNotification,
  clearLegacyReminderPrefs,
  getReminderErrorMessage,
  getReminderPermissionGranted,
  isReminderSchedulingUnavailableError,
  readReminderMap,
  requestReminderPermission,
  scheduleReminderNotification,
  writeReminderMap,
  type ReminderScheduleMap,
} from "@/lib/reminderNotifications";

export interface RemindersContextValue {
  /** True on iOS / Android (scheduling still needs a dev build on Expo Go Android). */
  supported: boolean;
  schedulingAvailable: boolean;
  /** Number of device notifications currently scheduled for item reminders. */
  scheduledCount: number;
  nextReminderAt: Date | null;
  /** True once the OS notification permission is granted. */
  permissionGranted: boolean;
  error: string | null;
  infoNote: string | null;
  clearError: () => void;
  /** Request OS notification permission (first reminder added, or retry). */
  ensurePermission: () => Promise<boolean>;
  /** Force a resync (e.g. after returning from device settings). */
  refreshReminders: () => void;
}

const RemindersContext = createContext<RemindersContextValue | undefined>(undefined);

/**
 * Per-item date reminders (v1.8.1, migration 021): reminders live on each
 * Task / Calendar event (`reminders` jsonb). This provider watches the tasks +
 * events data and keeps device-local notifications in sync — creating,
 * rescheduling, and cancelling them whenever an item (or its reminders) is
 * created, edited, completed, or deleted. Web is a no-op and Android Expo Go
 * keeps the reminders on the items without scheduling. OS notification
 * permission is requested the first time a reminder needs scheduling (shared
 * with the daily digest flow).
 */
export function RemindersProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();
  const { tasks, loading: tasksLoading } = useTasks();
  const { events, loading: calendarLoading } = useCalendarData();

  const supported = REMINDER_NOTIFICATIONS_SUPPORTED;
  const schedulingAvailable = REMINDER_SCHEDULING_AVAILABLE;

  const [error, setError] = useState<string | null>(null);
  const [runtimeInfoNote, setRuntimeInfoNote] = useState<string | null>(null);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [nextReminderAt, setNextReminderAt] = useState<Date | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [syncToken, setSyncToken] = useState(0);
  const activeUserIdRef = useRef<string | null>(null);
  const generationRef = useRef(0);
  const permissionAskedRef = useRef(false);

  const ready = onboardingStatus === "complete" && user !== null;

  // On sign-in / user switch: cancel the previous user's scheduled reminders,
  // clear the legacy v1.7.0 global prefs key, and read the OS permission state.
  useEffect(() => {
    let active = true;
    const nextUserId = user?.id ?? null;
    const previousUserId = activeUserIdRef.current;

    if (previousUserId && previousUserId !== nextUserId && supported && schedulingAvailable) {
      void readReminderMap(previousUserId)
        .then(async (map) => {
          for (const record of Object.values(map)) {
            await cancelReminderNotification(record.notificationId);
          }
          await writeReminderMap(previousUserId, {});
        })
        .catch(() => undefined);
    }

    activeUserIdRef.current = nextUserId;
    setNextReminderAt(null);
    setScheduledCount(0);
    setError(null);
    setRuntimeInfoNote(null);
    permissionAskedRef.current = false;

    if (!nextUserId || !supported) {
      setPermissionGranted(false);
      return () => {
        active = false;
      };
    }

    void clearLegacyReminderPrefs(nextUserId).catch(() => undefined);
    void getReminderPermissionGranted()
      .then((granted) => {
        if (active) setPermissionGranted(granted);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [user?.id, supported, schedulingAvailable]);

  // Recompute + resync scheduled notifications whenever tasks / events change
  // (create, edit, complete, delete) or a reminder is added / removed.
  useEffect(() => {
    if (!ready || !user || !supported || !schedulingAvailable) return;
    if (tasksLoading || calendarLoading) return;

    let active = true;
    generationRef.current += 1;
    const generation = generationRef.current;

    const run = async () => {
      try {
        const map = await readReminderMap(user.id);
        if (!active || generation !== generationRef.current) return;

        const plan = buildItemReminderPlan({ tasks, events }, new Date());
        const { cancel, keep, schedule } = diffReminderPlan(plan, map);

        for (const record of cancel) {
          await cancelReminderNotification(record.notificationId);
        }

        const nextMap: ReminderScheduleMap = { ...keep };

        if (schedule.length > 0) {
          let granted = await getReminderPermissionGranted();
          if (!active || generation !== generationRef.current) return;
          if (!granted && !permissionAskedRef.current) {
            // First reminder needs scheduling → ask the OS once (shared flow).
            permissionAskedRef.current = true;
            granted = await requestReminderPermission();
            if (!active || generation !== generationRef.current) return;
          }
          setPermissionGranted(granted);
          if (!granted) {
            setError(
              "Notifications are off for Keepwell OS. Enable them in device settings to get reminders.",
            );
          } else {
            for (const entry of schedule) {
              if (!active || generation !== generationRef.current) return;
              const notificationId = await scheduleReminderNotification({
                title: entry.title,
                body: entry.body,
                date: entry.triggerAt,
              });
              nextMap[entry.key] = {
                notificationId,
                signature: entry.signature,
                triggerAtIso: entry.triggerAt.toISOString(),
              };
            }
            setError(null);
          }
        } else {
          setError(null);
        }

        await writeReminderMap(user.id, nextMap);
        if (!active || generation !== generationRef.current) return;
        const scheduled = Object.values(nextMap).length;
        setScheduledCount(scheduled);
        setNextReminderAt(scheduled > 0 ? (plan[0]?.triggerAt ?? null) : null);
        setRuntimeInfoNote(null);
      } catch (syncError) {
        if (!active || generation !== generationRef.current) return;
        if (isReminderSchedulingUnavailableError(syncError)) {
          setRuntimeInfoNote(syncError.message);
          setError(null);
          setScheduledCount(0);
          setNextReminderAt(null);
          return;
        }
        setError(getReminderErrorMessage(syncError));
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [
    ready,
    user,
    supported,
    schedulingAvailable,
    tasks,
    events,
    tasksLoading,
    calendarLoading,
    syncToken,
  ]);

  const ensurePermission = useCallback(async (): Promise<boolean> => {
    if (!supported || !schedulingAvailable) return false;
    try {
      const alreadyGranted = await getReminderPermissionGranted();
      if (alreadyGranted) {
        setPermissionGranted(true);
        return true;
      }
      permissionAskedRef.current = true;
      const granted = await requestReminderPermission();
      setPermissionGranted(granted);
      if (!granted) {
        setError(
          "Notifications are off for Keepwell OS. Enable them in device settings to get reminders.",
        );
      }
      return granted;
    } catch (permissionError) {
      setError(getReminderErrorMessage(permissionError));
      return false;
    }
  }, [supported, schedulingAvailable]);

  const clearError = useCallback(() => setError(null), []);
  const refreshReminders = useCallback(() => {
    permissionAskedRef.current = false;
    setSyncToken((token) => token + 1);
  }, []);

  const infoNote = !supported
    ? "Reminders fire on the iOS and Android app. Your reminders stay saved with each item."
    : IS_EXPO_GO_ANDROID
      ? EXPO_GO_ANDROID_REMINDER_NOTICE
      : runtimeInfoNote;

  const value = useMemo<RemindersContextValue>(
    () => ({
      supported,
      schedulingAvailable,
      scheduledCount,
      nextReminderAt,
      permissionGranted,
      error,
      infoNote,
      clearError,
      ensurePermission,
      refreshReminders,
    }),
    [
      supported,
      schedulingAvailable,
      scheduledCount,
      nextReminderAt,
      permissionGranted,
      error,
      infoNote,
      clearError,
      ensurePermission,
      refreshReminders,
    ],
  );

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

export function useReminders(): RemindersContextValue {
  const context = useContext(RemindersContext);
  if (!context) {
    throw new Error("useReminders must be used within a RemindersProvider");
  }
  return context;
}
