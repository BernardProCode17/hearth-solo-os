import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";

import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import { EnergyFilterBar } from "@/components/tasks/EnergyFilterBar";
import { TaskItem } from "@/components/tasks/TaskItem";
import { NextBillSlot } from "@/components/today/NextBillSlot";
import { EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useTasks } from "@/context/TasksContext";
import {
  formatLongDate,
  getLocalTodayIso,
  selectTodayTasks,
  type EnergyFilter,
} from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { TaskRow } from "@/types/contracts";

/**
 * Today (#2): Low/Medium/High energy filter, tasks due today/overdue (plus a
 * "Done today" group), completion toggles, and the reserved next-bill slot.
 */
export default function TodayScreen() {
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

  const [energyFilter, setEnergyFilter] = useState<EnergyFilter>("all");
  const todayIso = getLocalTodayIso();
  const { active, completedToday } = selectTodayTasks(tasks, todayIso, energyFilter);
  const hasFilteredOutToday =
    energyFilter !== "all" &&
    active.length === 0 &&
    completedToday.length === 0 &&
    (() => {
      const unfiltered = selectTodayTasks(tasks, todayIso, "all");
      return unfiltered.active.length > 0 || unfiltered.completedToday.length > 0;
    })();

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
    if (hasFilteredOutToday) {
      return (
        <EmptyState
          icon="options-outline"
          title="No tasks match this energy filter"
          description="Try another energy level or show everything due today."
          actionLabel="Show all"
          onAction={() => setEnergyFilter("all")}
          className="py-8"
        />
      );
    }

    return (
      <EmptyState
        icon="checkmark-done-outline"
        title="You're all clear for today"
        description="Tasks due today or overdue will show up here. Starter tasks appear after onboarding."
        className="py-8"
      />
    );
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Today" right={<SettingsGearButton />} />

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
        <Text className="font-inter-medium text-sm text-text-secondary">
          {formatLongDate(todayIso)}
        </Text>

        <EnergyFilterBar
          value={energyFilter}
          onChange={setEnergyFilter}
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
          <InlineError
            message={actionError}
            onDismiss={clearActionError}
            className="mt-3"
          />
        ) : null}

        {loading && tasks.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : (
          <>
            <View className="mt-5">
              {active.length > 0 ? renderTaskList(active) : renderEmpty()}
            </View>

            {completedToday.length > 0 ? (
              <View className={active.length > 0 ? "mt-6" : "mt-5"}>
                <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                  Done today
                </Text>
                {renderTaskList(completedToday)}
              </View>
            ) : null}
          </>
        )}

        <View className="mt-6">
          <NextBillSlot />
        </View>
      </ScrollView>
    </View>
  );
}
