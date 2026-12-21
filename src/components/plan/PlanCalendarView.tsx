import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { CalendarAgenda } from "@/components/plan/CalendarAgenda";
import { CalendarGrid } from "@/components/plan/CalendarGrid";
import { InlineError } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { useCalendarData } from "@/context/CalendarDataContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import {
  buildMonthCalendar,
  findDayCell,
  getMonthKeyFromIso,
  shiftMonthKey,
  type CalendarDayCell,
} from "@/lib/calendarRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { TaskRow } from "@/types/contracts";

/**
 * Plan — Calendar View (#8): monthly grid (tasks + calendar_events +
 * budget_bills) honoring the home_profile week start, plus a day agenda.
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

  const { profile } = useOnboarding();

  const todayIso = getLocalTodayIso();
  const todayMonthKey = getMonthKeyFromIso(todayIso);
  const weekStartsOn = profile?.week_starts_on ?? "sunday";

  const [monthKey, setMonthKey] = useState(todayMonthKey);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const model = buildMonthCalendar({
    monthKey,
    weekStartsOn,
    todayIso,
    sources: { tasks, events, bills },
  });

  const selectedCell = findDayCell(model, selectedDate);
  const agendaItems = selectedCell?.items ?? [];
  const tasksById = new Map(tasks.map((task) => [task.id, task]));

  const loading = tasksLoading || calendarLoading || budgetLoading;
  const refreshing = tasksRefreshing || calendarRefreshing || budgetRefreshing;
  const loadError = tasksError ?? calendarError ?? budgetError;
  const actionError = tasksActionError ?? calendarActionError ?? budgetActionError;
  const hasAnyData = tasks.length > 0 || events.length > 0 || bills.length > 0;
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
    void Promise.all([refreshTasks(), refreshCalendar(), refreshBudget()]);
  };

  const handleToggleTask = (task: TaskRow) => {
    void toggleTask(task).catch(() => undefined);
  };

  const clearActionError = () => {
    clearTasksActionError();
    clearCalendarActionError();
    clearBudgetActionError();
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={hearthTokens.colors.primary}
          colors={[hearthTokens.colors.primary]}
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
          <Ionicons name="chevron-back" size={18} color={hearthTokens.colors.textPrimary} />
        </Pressable>

        <View className="flex-1 items-center">
          <Text className="font-inter-semibold text-base text-text-primary">{model.title}</Text>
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
          <Ionicons name="chevron-forward" size={18} color={hearthTokens.colors.textPrimary} />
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

      {loading && !hasAnyData ? (
        <View className="items-center py-10">
          <ActivityIndicator color={hearthTokens.colors.primary} />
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
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}
