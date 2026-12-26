import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { CalendarAgenda } from "@/components/plan/CalendarAgenda";
import { CalendarGrid } from "@/components/plan/CalendarGrid";
import { EventFormModal } from "@/components/plan/EventFormModal";
import { MonthYearJumpModal } from "@/components/plan/MonthYearJumpModal";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { InlineError } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { useCalendarData } from "@/context/CalendarDataContext";
import { useIdCards } from "@/context/IdCardsContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useReminders } from "@/context/RemindersContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useTasks } from "@/context/TasksContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { isValidIsoDate } from "@/lib/calendarPickerRules";
import {
  buildMonthCalendar,
  findDayCell,
  getMonthKeyFromIso,
  shiftMonthKey,
  type CalendarDayCell,
  type CalendarEventItem,
  type CalendarReminderItem,
} from "@/lib/calendarRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { keepwellTokens } from "@/theme/tokens";
import type { TaskRow } from "@/types/contracts";

/**
 * Plan — Calendar View (#8, extended in v1.7.0 / v1.8.1): monthly grid honoring
 * the home_profile week start + a day agenda. Sources: tasks, calendar_events,
 * budget_bills, plus vehicle renewals, lease dates, maintenance visits, ID
 * card expiry, and Work schedule dates. The month title opens a month/year
 * jump sheet; agenda rows tap through to their screen, and tasks / events open
 * the Edit Task / Edit Event modals when tapped.
 */
export function PlanCalendarView() {
  const {
    tasks,
    loading: tasksLoading,
    refreshing: tasksRefreshing,
    error: tasksError,
    actionError: tasksActionError,
    clearActionError: clearTasksActionError,
    pendingIds,
    refresh: refreshTasks,
    toggleTask,
  } = useTasks();

  const {
    events,
    loading: calendarLoading,
    refreshing: calendarRefreshing,
    error: calendarError,
    actionError: calendarActionError,
    clearActionError: clearCalendarActionError,
    refresh: refreshCalendar,
  } = useCalendarData();

  const {
    bills,
    loading: budgetLoading,
    refreshing: budgetRefreshing,
    error: budgetError,
    actionError: budgetActionError,
    clearActionError: clearBudgetActionError,
    refresh: refreshBudget,
  } = useBudget();

  const {
    vehicles,
    loading: vehiclesLoading,
    refreshing: vehiclesRefreshing,
    error: vehiclesError,
    refresh: refreshVehicles,
  } = useVehicles();

  const {
    requests,
    leases,
    loading: renterLoading,
    refreshing: renterRefreshing,
    error: renterError,
    refresh: refreshRenter,
  } = useRenterCare();

  const {
    cards,
    loading: cardsLoading,
    refreshing: cardsRefreshing,
    error: cardsError,
    refresh: refreshCards,
  } = useIdCards();

  const {
    jobs,
    loading: workLoading,
    refreshing: workRefreshing,
    error: workError,
    refresh: refreshWork,
  } = useWork();

  const reminders = useReminders();
  const { profile } = useOnboarding();

  const todayIso = getLocalTodayIso();
  const todayMonthKey = getMonthKeyFromIso(todayIso);
  const weekStartsOn = profile?.week_starts_on ?? "sunday";

  const [monthKey, setMonthKey] = useState(todayMonthKey);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [jumpVisible, setJumpVisible] = useState(false);
  /** v1.8.1: agenda rows open the Edit Task / Edit Event modals. */
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  /** v1.7.0: Global Search jumps here with `/plan?view=calendar&date=YYYY-MM-DD`. */
  const params = useLocalSearchParams<{ date?: string; t?: string }>();
  const dateParam = Array.isArray(params.date) ? params.date[0] : params.date;
  const handledDateRef = useRef<string | null>(null);
  useEffect(() => {
    const date = (dateParam ?? "").trim();
    if (!date || !isValidIsoDate(date)) return;
    if (handledDateRef.current === date) return;
    handledDateRef.current = date;
    router.setParams({ date: "", t: "" });
    setMonthKey(getMonthKeyFromIso(date));
    setSelectedDate(date);
  }, [dateParam]);

  const model = buildMonthCalendar({
    monthKey,
    weekStartsOn,
    todayIso,
    sources: {
      tasks,
      events,
      bills,
      vehicles,
      leases,
      maintenance: requests,
      idCards: cards,
      jobs,
    },
  });

  const selectedCell = findDayCell(model, selectedDate);
  const agendaItems = selectedCell?.items ?? [];
  const tasksById = new Map(tasks.map((task) => [task.id, task]));

  const loading =
    tasksLoading || calendarLoading || budgetLoading || vehiclesLoading || renterLoading || cardsLoading || workLoading;
  const refreshing =
    tasksRefreshing ||
    calendarRefreshing ||
    budgetRefreshing ||
    vehiclesRefreshing ||
    renterRefreshing ||
    cardsRefreshing ||
    workRefreshing;
  const loadError =
    tasksError ?? calendarError ?? budgetError ?? vehiclesError ?? renterError ?? cardsError ?? workError;
  const actionError = tasksActionError ?? calendarActionError ?? budgetActionError;
  const hasAnyData =
    tasks.length > 0 ||
    events.length > 0 ||
    bills.length > 0 ||
    vehicles.length > 0 ||
    leases.length > 0 ||
    requests.length > 0 ||
    cards.length > 0 ||
    jobs.length > 0;
  const showBackToToday = monthKey !== todayMonthKey || selectedDate !== todayIso;

  const goToMonth = (nextMonthKey: string) => {
    setMonthKey(nextMonthKey);
    setSelectedDate(nextMonthKey === todayMonthKey ? todayIso : `${nextMonthKey}-01`);
  };

  const handleSelectCell = (cell: CalendarDayCell) => {
    if (!cell.isCurrentMonth) {
      setMonthKey(getMonthKeyFromIso(cell.date));
    }
    setSelectedDate(cell.date);
  };

  const handleRefresh = () => {
    void Promise.all([
      refreshTasks(),
      refreshCalendar(),
      refreshBudget(),
      refreshVehicles(),
      refreshRenter(),
      refreshCards(),
      refreshWork(),
    ]);
  };

  const handleToggleTask = (task: TaskRow) => {
    void toggleTask(task).catch(() => undefined);
  };

  const clearActionError = () => {
    clearTasksActionError();
    clearCalendarActionError();
    clearBudgetActionError();
  };

  const handleOpenReminder = (item: CalendarReminderItem) => {
    switch (item.type) {
      case "vehicle":
        router.push("/vehicles");
        return;
      case "lease":
        router.push("/lease");
        return;
      case "maintenance":
        router.push("/maintenance");
        return;
      case "id_card":
        router.push("/ids");
        return;
      case "work":
        router.push("/work");
        return;
    }
  };

  const handleEditEvent = (item: CalendarEventItem) => {
    setEditingEventId(item.sourceId);
  };

  const editingEvent = editingEventId
    ? (events.find((event) => event.id === editingEventId) ?? null)
    : null;

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={keepwellTokens.colors.primary}
          colors={[keepwellTokens.colors.primary]}
        />
      }
    >
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => goToMonth(shiftMonthKey(monthKey, -1))}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
        >
          <Ionicons name="chevron-back" size={18} color={keepwellTokens.colors.textPrimary} />
        </Pressable>

        <View className="flex-1 items-center">
          <Pressable
            onPress={() => setJumpVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Jump to month and year — currently ${model.title}`}
            hitSlop={8}
            className="flex-row items-center active:opacity-70"
          >
            <Text className="font-inter-semibold text-base text-text-primary">{model.title}</Text>
            <Ionicons
              name="chevron-down"
              size={14}
              color={keepwellTokens.colors.textPrimary}
              style={{ marginLeft: 4 }}
            />
          </Pressable>
          {showBackToToday ? (
            <Pressable
              onPress={() => {
                setMonthKey(todayMonthKey);
                setSelectedDate(todayIso);
              }}
              accessibilityRole="button"
              accessibilityLabel="Back to today"
              hitSlop={8}
              className="mt-1 active:opacity-70"
            >
              <Text className="font-inter-semibold text-xs text-primary">Back to today</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => goToMonth(shiftMonthKey(monthKey, 1))}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
        >
          <Ionicons name="chevron-forward" size={18} color={keepwellTokens.colors.textPrimary} />
        </Pressable>
      </View>

      {loadError ? (
        <InlineError
          message={loadError}
          actionLabel="Retry"
          onAction={handleRefresh}
          className="mt-4"
        />
      ) : null}

      {actionError ? (
        <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
      ) : null}

      {reminders.error ? (
        <InlineError
          message={reminders.error}
          onDismiss={reminders.clearError}
          className="mt-3"
        />
      ) : null}

      {loading && !hasAnyData ? (
        <View className="items-center py-10">
          <ActivityIndicator color={keepwellTokens.colors.primary} />
        </View>
      ) : (
        <>
          <View className="mt-4">
            <CalendarGrid
              model={model}
              selectedDate={selectedDate}
              onSelectDate={handleSelectCell}
            />
          </View>

          <View className="mt-5">
            <CalendarAgenda
              selectedDate={selectedDate}
              todayIso={todayIso}
              items={agendaItems}
              tasksById={tasksById}
              pendingIds={pendingIds}
              onToggleTask={handleToggleTask}
              onEditTask={(task) => setEditingTask(task)}
              onEditEvent={handleEditEvent}
              onOpenReminder={handleOpenReminder}
            />
          </View>
        </>
      )}

      <MonthYearJumpModal
        visible={jumpVisible}
        monthKey={monthKey}
        onClose={() => setJumpVisible(false)}
        onSelectMonthKey={goToMonth}
      />

      <TaskFormModal task={editingTask} onClose={() => setEditingTask(null)} />

      <EventFormModal event={editingEvent} onClose={() => setEditingEventId(null)} />
    </ScrollView>
  );
}
