import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { fetchBills } from "@/lib/bills";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
  type CalendarEventCreateInput,
  type CalendarEventUpdateInput,
} from "@/lib/calendarEvents";
import { getCalendarErrorMessage } from "@/lib/calendarRules";
import type { BudgetBillRow, CalendarEventRow } from "@/types/contracts";

export interface CalendarDataContextValue {
  events: CalendarEventRow[];
  bills: BudgetBillRow[];
  loading: boolean;
  refreshing: boolean;
  /** Load/refresh failure message. */
  error: string | null;
  /** Latest event-mutation failure message (dismissible banner). */
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<void>;
  createEvent: (input: CalendarEventCreateInput) => Promise<CalendarEventRow>;
  updateEvent: (eventId: string, patch: CalendarEventUpdateInput) => Promise<CalendarEventRow>;
  deleteEvent: (eventId: string) => Promise<void>;
}

const CalendarDataContext = createContext<CalendarDataContextValue | undefined>(undefined);

/**
 * Shared calendar data for Plan — Calendar View (#8): `calendar_events` plus
 * read-only `budget_bills` for the unified monthly agenda. Loads once
 * onboarding is complete + a user is signed in (guest preview stays empty).
 */
export function CalendarDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [bills, setBills] = useState<BudgetBillRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setEvents([]);
      setBills([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchCalendarEvents(user.id), fetchBills(user.id)])
      .then(([eventRows, billRows]) => {
        if (!active) return;
        setEvents(eventRows);
        setBills(billRows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getCalendarErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user]);

  const refresh = useCallback(async () => {
    if (!user || onboardingStatus !== "complete") return;
    setRefreshing(true);
    setError(null);
    try {
      const [eventRows, billRows] = await Promise.all([
        fetchCalendarEvents(user.id),
        fetchBills(user.id),
      ]);
      setEvents(eventRows);
      setBills(billRows);
    } catch (loadError) {
      setError(getCalendarErrorMessage(loadError));
    } finally {
      setRefreshing(false);
    }
  }, [user, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createEvent = useCallback(
    async (input: CalendarEventCreateInput): Promise<CalendarEventRow> => {
      if (!user) throw new Error("Sign in to manage calendar events.");
      setActionError(null);
      try {
        const created = await createCalendarEvent(user.id, input);
        setEvents((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getCalendarErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateEvent = useCallback(
    async (eventId: string, patch: CalendarEventUpdateInput): Promise<CalendarEventRow> => {
      if (!user) throw new Error("Sign in to manage calendar events.");
      setActionError(null);
      try {
        const updated = await updateCalendarEvent(user.id, eventId, patch);
        setEvents((current) =>
          current.map((event) => (event.id === updated.id ? updated : event)),
        );
        return updated;
      } catch (mutationError) {
        const message = getCalendarErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteEvent = useCallback(
    async (eventId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage calendar events.");
      setActionError(null);
      try {
        await deleteCalendarEvent(user.id, eventId);
        setEvents((current) => current.filter((event) => event.id !== eventId));
      } catch (mutationError) {
        const message = getCalendarErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<CalendarDataContextValue>(
    () => ({
      events,
      bills,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createEvent,
      updateEvent,
      deleteEvent,
    }),
    [
      events,
      bills,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createEvent,
      updateEvent,
      deleteEvent,
    ],
  );

  return <CalendarDataContext.Provider value={value}>{children}</CalendarDataContext.Provider>;
}

export function useCalendarData(): CalendarDataContextValue {
  const context = useContext(CalendarDataContext);
  if (!context) {
    throw new Error("useCalendarData must be used within a CalendarDataProvider");
  }
  return context;
}
