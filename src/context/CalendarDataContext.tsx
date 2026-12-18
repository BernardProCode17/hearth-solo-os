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
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
  type CalendarEventCreateInput,
  type CalendarEventUpdateInput,
} from "@/lib/calendarEvents";
import { getCalendarErrorMessage } from "@/lib/calendarRules";
import type { CalendarEventRow } from "@/types/contracts";

export interface CalendarDataContextValue {
  events: CalendarEventRow[];
  loading: boolean;
  refreshing: boolean;
  /** Load/refresh failure message. */
  error: string | null;
  /** Latest event-mutation failure message (dismissible banner). */
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createEvent: (input: CalendarEventCreateInput) => Promise<CalendarEventRow>;
  updateEvent: (eventId: string, patch: CalendarEventUpdateInput) => Promise<CalendarEventRow>;
  deleteEvent: (eventId: string) => Promise<void>;
}

const CalendarDataContext = createContext<CalendarDataContextValue | undefined>(undefined);

/**
 * Shared calendar events state for Plan — Calendar View (#8). Bills live in
 * `BudgetContext` (single source for Budget, Today, and the Calendar bill
 * dots). Loads once onboarding is complete + a user is signed in.
 */
export function CalendarDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setEvents([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchCalendarEvents(user.id)
      .then((eventRows) => {
        if (!active) return;
        setEvents(eventRows);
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
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      const eventRows = await fetchCalendarEvents(user.id);
      setEvents(eventRows);
      return true;
    } catch (loadError) {
      setError(getCalendarErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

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
