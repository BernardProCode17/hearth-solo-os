import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";

import { EnergyFilterBar } from "@/components/tasks/EnergyFilterBar";
import { TaskItem } from "@/components/tasks/TaskItem";
import { EmptyState, InlineError, ScreenHeader, SegmentedControl } from "@/components/ui";
import { useTasks } from "@/context/TasksContext";
import {
  countPlanSegments,
  getLocalTodayIso,
  selectRecurringTasks,
  selectTodayTasks,
  selectUpcomingTasks,
  type EnergyFilter,
  type PlanSegment,
} from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { TaskRow } from "@/types/contracts";

const SEGMENT_OPTIONS: { value: PlanSegment; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "recurring", label: "Recurring" },
];

/** Plan — Tasks View (#7): Today / Upcoming / Recurring segments + energy filter. */
export default function PlanScreen() {
  const {
    tasks,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    pendingIds,
    refresh,
    toggleTask,
  } = useTasks();

  const [segment, setSegment] = useState<PlanSegment>("today");
  const [energyFilter, setEnergyFilter] = useState<EnergyFilter>("all");

  const todayIso = getLocalTodayIso();
  const todayGroups = selectTodayTasks(tasks, todayIso, energyFilter);
  const upcoming = selectUpcomingTasks(tasks, todayIso, energyFilter);
  const recurring = selectRecurringTasks(tasks, energyFilter);
  const counts = countPlanSegments(tasks, todayIso, energyFilter);
  const unfilteredCounts = countPlanSegments(tasks, todayIso, "all");

  const segmentOptions = SEGMENT_OPTIONS.map((option) => ({
    ...option,
    count: counts[option.value],
  }));

  const filteredOut =
    energyFilter !== "all" && counts[segment] === 0 && unfilteredCounts[segment] > 0;

  const handleToggle = (task: TaskRow) => {
    void toggleTask(task).catch(() => undefined);
  };

  const renderTaskList = (list: TaskRow[]) => (
    <View className="gap-3">
      {list.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          todayIso={todayIso}
          pending={pendingIds.includes(task.id)}
          onToggle={() => handleToggle(task)}
        />
      ))}
    </View>
  );

  const renderEmpty = () => {
    if (filteredOut) {
      return (
        <EmptyState
          icon="options-outline"
          title="No tasks match this energy filter"
          description="Try another energy level or show all tasks in this segment."
          actionLabel="Show all"
          onAction={() => setEnergyFilter("all")}
          className="py-8"
        />
      );
    }

    if (segment === "today") {
      return (
        <EmptyState
          icon="checkmark-done-outline"
          title="Nothing due today"
          description="Tasks due today or overdue show up here."
          className="py-8"
        />
      );
    }

    if (segment === "upcoming") {
      return (
        <EmptyState
          icon="calendar-outline"
          title="No upcoming tasks"
          description="Tasks with a future due date show up here."
          className="py-8"
        />
      );
    }

    return (
      <EmptyState
        icon="repeat-outline"
        title="No recurring tasks yet"
        description="Daily, weekly, and monthly tasks show up here."
        className="py-8"
      />
    );
  };

  const hasTodayItems = todayGroups.active.length > 0 || todayGroups.completedToday.length > 0;
  const segmentList = segment === "upcoming" ? upcoming : recurring;

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Plan" />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        <EnergyFilterBar value={energyFilter} onChange={setEnergyFilter} />

        <SegmentedControl
          options={segmentOptions}
          value={segment}
          onChange={setSegment}
          className="mt-3"
        />

        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mt-4"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
        ) : null}

        {loading && tasks.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : (
          <View className="mt-4">
            {segment === "today" ? (
              hasTodayItems ? (
                <>
                  {todayGroups.active.length > 0 ? renderTaskList(todayGroups.active) : null}
                  {todayGroups.completedToday.length > 0 ? (
                    <View className={todayGroups.active.length > 0 ? "mt-6" : ""}>
                      <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                        Done today
                      </Text>
                      {renderTaskList(todayGroups.completedToday)}
                    </View>
                  ) : null}
                </>
              ) : (
                renderEmpty()
              )
            ) : segmentList.length > 0 ? (
              renderTaskList(segmentList)
            ) : (
              renderEmpty()
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
