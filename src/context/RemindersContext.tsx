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
import { useIdCards } from "@/context/IdCardsContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import {
  EXPO_GO_ANDROID_REMINDER_NOTICE,
  IS_EXPO_GO_ANDROID,
  REMINDER_NOTIFICATIONS_SUPPORTED,
  REMINDER_SCHEDULING_AVAILABLE,
  cancelReminderNotification,
  getReminderErrorMessage,
  getReminderPermissionGranted,
  isReminderSchedulingUnavailableError,
  readReminderMap,
  readReminderPrefs,
  requestReminderPermission,
  scheduleReminderNotification,
  writeReminderMap,
  writeReminderPrefs,
  type ReminderScheduleMap,
} from "@/lib/reminderNotifications";
import {
  REMINDER_DEFAULT_HOUR,
  REMINDER_DEFAULT_LEAD,
  buildReminderPlan,
  collectReminderCandidates,
  formatReminderNotification,
  isReminderLeadKey,
  type ReminderCandidate,
  type ReminderLeadKey,
  type ReminderPlanEntry,
} from "@/lib/reminderRules";
import type { IsoDate } from "@/types/contracts";

/** Shape the Calendar agenda passes when the user taps a reminder bell. */
export interface ReminderItemInput {
  key: string;
  date: IsoDate;
  title: string;
  label: string;
}

export interface RemindersContextValue {
  supported: boolean;
  /** False on Android Expo Go (native channel/scheduling is unavailable there). */
  schedulingAvailable: boolean;
  /** Master switch for date reminders. */
  enabled: boolean;
  /** Global lead time (off / 1h / 1d / 1w). */
  lead: ReminderLeadKey;
  busy: boolean;
  error: string | null;
  infoNote: string | null;
  clearError: () => void;
  /** Reminder keys with a per-date bell turned on. */
  itemKeys: string[];
  scheduledCount: number;
  nextReminderAt: Date | null;
  isReminderOn: (key: string) => boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  setLead: (lead: ReminderLeadKey) => Promise<void>;
  toggleItemReminder: (item: ReminderItemInput) => Promise<void>;
  refreshReminders: () => void;
}

const RemindersContext = createContext<RemindersContextValue | undefined>(undefined);

/**
 * Date reminders (v1.7.0): opt-in device-local notifications for vehicle
 * renewals, lease dates, maintenance visits, ID card expiry, and Work
 * schedule dates. Prefs + scheduled ids live in AsyncStorage per user;
 * web is a no-op and Android Expo Go keeps preferences without scheduling.
 */
export function RemindersProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();
  const { vehicles, loading: vehiclesLoading } = useVehicles();
  const { requests, leases, loading: renterLoading } = useRenterCare();
  const { cards, loading: cardsLoading } = useIdCards();
  const { jobs, loading: workLoading } = useWork();

  const supported = REMINDER_NOTIFICATIONS_SUPPORTED;
  const schedulingAvailable = REMINDER_SCHEDULING_AVAILABLE;
  const [enabled, setEnabledState] = useState(false);
  const [lead, setLeadState] = useState<ReminderLeadKey>(REMINDER_DEFAULT_LEAD);
  const [itemKeys, setItemKeysState] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runtimeInfoNote, setRuntimeInfoNote] = useState<string | null>(null);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [nextReminderAt, setNextReminderAt] = useState<Date | null>(null);
  const [syncToken, setSyncToken] = useState(0);
  const activeUserIdRef = useRef<string | null>(null);
  const generationRef = useRef(0);

  const ready = onboardingStatus === "complete" && user !== null;

  const candidates = useMemo<ReminderCandidate[]>(
    () =>
      collectReminderCandidates({
        vehicles,
        leases,
        maintenance: requests,
        idCards: cards,
        jobs,
      }),
    [vehicles, leases, requests, cards, jobs],
  );

  // Load prefs on user change; cancel a previous user's scheduled reminders on switch/sign-out.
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

    if (!nextUserId || !supported) {
      setEnabledState(false);
      setLeadState(REMINDER_DEFAULT_LEAD);
      setItemKeysState([]);
      return () => {
        active = false;
      };
    }

    void readReminderPrefs(nextUserId)
      .then((prefs) => {
        if (!active) return;
        setEnabledState(prefs.enabled);
        setLeadState(prefs.lead);
        setItemKeysState(prefs.itemKeys);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [user?.id, supported, schedulingAvailable]);

  // Recompute + resync scheduled reminders whenever prefs or source data change.
  useEffect(() => {
    if (
      !ready ||
      !user ||
      !supported ||
      !schedulingAvailable ||
      vehiclesLoading ||
      renterLoading ||
      cardsLoading ||
      workLoading
    ) {
      return;
    }

    let active = true;
    generationRef.current += 1;
    const generation = generationRef.current;

    const run = async () => {
      try {
        const map = await readReminderMap(user.id);
        if (!active || generation !== generationRef.current) return;

        const cancelAll = async () => {
          for (const record of Object.values(map)) {
            await cancelReminderNotification(record.notificationId);
          }
          await writeReminderMap(user.id, {});
          if (active && generation === generationRef.current) {
            setScheduledCount(0);
            setNextReminderAt(null);
          }
        };

        let plan: ReminderPlanEntry[] = [];
        if (enabled && lead !== "off" && itemKeys.length > 0) {
          const granted = await getReminderPermissionGranted();
          if (!active || generation !== generationRef.current) return;
          if (!granted) {
            await cancelAll();
            if (active) {
              setRuntimeInfoNote(null);
              setError(
                "Notifications are off for Hearth. Enable them in device settings to get reminders.",
              );
            }
            return;
          }
          plan = buildReminderPlan(candidates, itemKeys, lead, new Date(), REMINDER_DEFAULT_HOUR);
        }

        const planByKey = new Map(plan.map((entry) => [entry.key, entry]));
        const nextMap: ReminderScheduleMap = {};

        for (const [key, record] of Object.entries(map)) {
          const entry = planByKey.get(key);
          if (!entry || entry.signature !== record.signature) {
            await cancelReminderNotification(record.notificationId);
          } else {
            nextMap[key] = record;
          }
        }

        for (const entry of plan) {
          if (nextMap[entry.key]) continue;
          if (!active || generation !== generationRef.current) return;
          const notification = formatReminderNotification(entry);
          const notificationId = await scheduleReminderNotification({
            title: notification.title,
            body: notification.body,
            date: entry.triggerAt,
          });
          nextMap[entry.key] = {
            notificationId,
            signature: entry.signature,
            triggerAtIso: entry.triggerAt.toISOString(),
          };
        }

        await writeReminderMap(user.id, nextMap);
        if (!active || generation !== generationRef.current) return;
        setScheduledCount(Object.keys(nextMap).length);
        setNextReminderAt(plan[0]?.triggerAt ?? null);
        setRuntimeInfoNote(null);
        setError(null);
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
    enabled,
    lead,
    itemKeys,
    candidates,
    vehiclesLoading,
    renterLoading,
    cardsLoading,
    workLoading,
    syncToken,
  ]);

  const persistPrefs = useCallback(
    async (userId: string, next: { enabled: boolean; lead: ReminderLeadKey; itemKeys: string[] }) => {
      await writeReminderPrefs(userId, next);
    },
    [],
  );

  const setEnabled = useCallback(
    async (next: boolean) => {
      if (!supported) {
        setError("Date reminders are available on the iOS and Android app.");
        return;
      }
      if (!user) {
        setError("Sign in to change reminder settings.");
        return;
      }
      setBusy(true);
      setError(null);
      setRuntimeInfoNote(null);
      try {
        if (!next) {
          if (schedulingAvailable) {
            const map = await readReminderMap(user.id);
            for (const record of Object.values(map)) {
              await cancelReminderNotification(record.notificationId);
            }
            await writeReminderMap(user.id, {});
          }
          await persistPrefs(user.id, { enabled: false, lead, itemKeys });
          setEnabledState(false);
          setScheduledCount(0);
          setNextReminderAt(null);
          return;
        }
        if (!schedulingAvailable) {
          // Android Expo Go: save the preference without touching native APIs.
          await persistPrefs(user.id, { enabled: true, lead, itemKeys });
          setEnabledState(true);
          return;
        }
        const granted = await requestReminderPermission();
        if (!granted) {
          setError(
            "Notifications are off for Hearth. Enable them in device settings to get reminders.",
          );
          return;
        }
        await persistPrefs(user.id, { enabled: true, lead, itemKeys });
        setEnabledState(true);
        setSyncToken((token) => token + 1);
      } catch (toggleError) {
        setError(getReminderErrorMessage(toggleError));
      } finally {
        setBusy(false);
      }
    },
    [supported, schedulingAvailable, user, lead, itemKeys, persistPrefs],
  );

  const setLead = useCallback(
    async (nextLead: ReminderLeadKey) => {
      if (!isReminderLeadKey(nextLead)) return;
      setLeadState(nextLead);
      setError(null);
      if (!user) return;
      try {
        await persistPrefs(user.id, { enabled, lead: nextLead, itemKeys });
        setSyncToken((token) => token + 1);
      } catch {
        // Keep the in-memory lead even if AsyncStorage fails.
      }
    },
    [user, enabled, itemKeys, persistPrefs],
  );

  const toggleItemReminder = useCallback(
    async (item: ReminderItemInput) => {
      if (!supported) {
        setError("Date reminders are available on the iOS and Android app.");
        return;
      }
      if (!user) {
        setError("Sign in to change reminder settings.");
        return;
      }
      setError(null);
      const turningOn = !itemKeys.includes(item.key);
      let nextEnabled = enabled;
      if (turningOn && !enabled) {
        if (schedulingAvailable) {
          const alreadyGranted = await getReminderPermissionGranted();
          const granted = alreadyGranted || (await requestReminderPermission());
          if (!granted) {
            setError(
              "Notifications are off for Hearth. Enable them in device settings to get reminders.",
            );
            return;
          }
        }
        nextEnabled = true;
        setEnabledState(true);
      }
      const nextKeys = turningOn
        ? [...itemKeys, item.key]
        : itemKeys.filter((key) => key !== item.key);
      setItemKeysState(nextKeys);
      try {
        await persistPrefs(user.id, { enabled: nextEnabled, lead, itemKeys: nextKeys });
        setSyncToken((token) => token + 1);
      } catch {
        // Keep the in-memory selection even if AsyncStorage fails.
      }
    },
    [supported, schedulingAvailable, user, enabled, lead, itemKeys, persistPrefs],
  );

  const clearError = useCallback(() => setError(null), []);
  const refreshReminders = useCallback(() => setSyncToken((token) => token + 1), []);
  const isReminderOn = useCallback((key: string) => itemKeys.includes(key), [itemKeys]);

  const infoNote = !supported
    ? "Date reminders are delivered on the iOS and Android app."
    : IS_EXPO_GO_ANDROID
      ? EXPO_GO_ANDROID_REMINDER_NOTICE
      : runtimeInfoNote;

  const value = useMemo<RemindersContextValue>(
    () => ({
      supported,
      schedulingAvailable,
      enabled,
      lead,
      busy,
      error,
      infoNote,
      clearError,
      itemKeys,
      scheduledCount,
      nextReminderAt,
      isReminderOn,
      setEnabled,
      setLead,
      toggleItemReminder,
      refreshReminders,
    }),
    [
      supported,
      schedulingAvailable,
      enabled,
      lead,
      busy,
      error,
      infoNote,
      clearError,
      itemKeys,
      scheduledCount,
      nextReminderAt,
      isReminderOn,
      setEnabled,
      setLead,
      toggleItemReminder,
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

