import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { EnergyFilterSheet } from "@/components/plan/EnergyFilterSheet";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { TaskRow } from "@/components/tasks/TaskRow";
import { EmptyState, GroupedCard, InlineError, StatusDot } from "@/components/ui";
import { useI18n } from "@/context/LanguageContext";
import { useTasks } from "@/context/TasksContext";
import { cn } from "@/lib/cn";
import {
  countPlanSegments,
  getLocalTodayIso,
  selectRecurringTasks,
  selectTodayTasks,
  selectUpcomingTasks,
  type EnergyFilter,
  type PlanSegment,
} from "@/lib/taskRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { TaskRow as TaskRowData } from "@/types/contracts";

/**
 * Plan — Tasks View (#7, v1.5 UI 2 declutter): Today / Upcoming / Recurring text
 * tabs + one compact Filter button (energy pills live in a bottom sheet) and
 * grouped hairline task rows with subtle energy priority dots.
 */
export function PlanTasksView() {
  const { t } = useI18n();
  const segmentOptionsBase: { value: PlanSegment; label: string }[] = [
    { value: "today", label: t("plan.tabToday") },
    { value: "upcoming", label: t("plan.tabUpcoming") },
    { value: "recurring", label: t("plan.tabRecurring") },
  ];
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
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  /** v1.8.1: task being edited (tap a task row to open the Edit Task modal). */
  const [editingTask, setEditingTask] = useState<TaskRowData | null>(null);

  const todayIso = getLocalTodayIso();
  const todayGroups = selectTodayTasks(tasks, todayIso, energyFilter);
  const upcoming = selectUpcomingTasks(tasks, todayIso, energyFilter);
  const recurring = selectRecurringTasks(tasks, energyFilter);
  const counts = countPlanSegments(tasks, todayIso, energyFilter);
  const unfilteredCounts = countPlanSegments(tasks, todayIso, "all");

  const segmentOptions = segmentOptionsBase.map((option) => ({
    ...option,
    count: counts[option.value],
  }));

  const filteredOut =
    energyFilter !== "all" && counts[segment] === 0 && unfilteredCounts[segment] > 0;

  const handleToggle = (task: TaskRowData) => {
    void toggleTask(task).catch(() => undefined);
  };

  const renderTaskList = (list: TaskRowData[]) => (
    <GroupedCard>
      {list.map((task, index) => (
        <TaskRow
          key={task.id}
          task={task}
          todayIso={todayIso}
          pending={pendingIds.includes(task.id)}
          divider={index > 0}
          onToggle={() => handleToggle(task)}
          onPress={() => setEditingTask(task)}
        />
      ))}
    </GroupedCard>
  );

  const renderEmpty = () => {
    if (filteredOut) {
      return (
        <EmptyState
          icon="options-outline"
          title={t("today.emptyFilterTitle")}
          description={t("plan.emptyFilterDesc")}
          actionLabel={t("common.showAll")}
          onAction={() => setEnergyFilter("all")}
          className="py-8"
        />
      );
    }

    if (segment === "today") {
      return (
        <EmptyState
          icon="checkmark-done-outline"
          title={t("plan.nothingDueToday")}
          description={t("plan.nothingDueTodayDesc")}
          className="py-8"
        />
      );
    }

    if (segment === "upcoming") {
      return (
        <EmptyState
          icon="calendar-outline"
          title={t("plan.noUpcoming")}
          description={t("plan.noUpcomingDesc")}
          className="py-8"
        />
      );
    }

    return (
      <EmptyState
        icon="repeat-outline"
        title={t("plan.noRecurring")}
        description={t("plan.noRecurringDesc")}
        className="py-8"
      />
    );
  };

  const hasTodayItems = todayGroups.active.length > 0 || todayGroups.completedToday.length > 0;
  const segmentList = segment === "upcoming" ? upcoming : recurring;

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            void refresh();
          }}
          tintColor={keepwellTokens.colors.primary}
          colors={[keepwellTokens.colors.primary]}
        />
      }
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row flex-wrap items-center">
          {segmentOptions.map((option, index) => {
            const selected = option.value === segment;
            return (
              <View key={option.value} className="flex-row items-center">
                {index > 0 ? (
                  <Text className="mx-2 font-inter-regular text-sm text-text-secondary">·</Text>
                ) : null}
                <Pressable
                  onPress={() => setSegment(option.value)}
                  accessibilityRole="tab"
                  accessibilityLabel={`${option.label}, ${option.count} ${option.count === 1 ? "task" : "tasks"}`}
                  accessibilityState={{ selected }}
                  hitSlop={6}
                  className={cn(
                    "border-b-2 pb-1 active:opacity-70",
                    selected ? "border-primary" : "border-transparent",
                  )}
                >
                  <Text
                    className={cn(
                      "font-inter-semibold text-sm",
                      selected ? "text-primary" : "text-text-secondary",
                    )}
                  >
                    {option.label}{" "}
                    <Text style={tabularNums} className="font-inter-medium text-[13px]">
                      {option.count}
                    </Text>
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={() => setFilterSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            energyFilter === "all" ? "Filter by energy" : `Filter by energy: ${energyFilter}`
          }
          hitSlop={6}
          className={cn(
            "h-9 w-9 items-center justify-center rounded-full border bg-surface active:opacity-80",
            energyFilter === "all" ? "border-border" : "border-primary",
          )}
        >
          <Ionicons
            name="options-outline"
            size={17}
            color={
              energyFilter === "all"
                ? keepwellTokens.colors.textSecondary
                : keepwellTokens.colors.primary
            }
          />
          {energyFilter !== "all" ? (
            <View className="absolute right-0.5 top-0.5">
              <StatusDot tone="sage" size={7} />
            </View>
          ) : null}
        </Pressable>
      </View>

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
          <ActivityIndicator color={keepwellTokens.colors.primary} />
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

      <EnergyFilterSheet
        visible={filterSheetOpen}
        value={energyFilter}
        onChange={setEnergyFilter}
        onClose={() => setFilterSheetOpen(false)}
      />

      <TaskFormModal task={editingTask} onClose={() => setEditingTask(null)} />
    </ScrollView>
  );
}
