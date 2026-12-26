import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { ConfirmEmailBanner } from "@/components/auth/ConfirmEmailBanner";
import { EnergyFilterBar } from "@/components/tasks/EnergyFilterBar";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { TaskRow } from "@/components/tasks/TaskRow";
import { MoneySnapshotCard } from "@/components/today/MoneySnapshotCard";
import { SuppliesPulseCard } from "@/components/today/SuppliesPulseCard";
import { TodayHeader } from "@/components/today/TodayHeader";
import { UpNextCard, type UpNextItem } from "@/components/today/UpNextCard";
import { EmptyState, GroupedCard, InlineError, StatusDot } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useI18n } from "@/context/LanguageContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useIdCards } from "@/context/IdCardsContext";
import { getTaxSettingsFromProfile, usePurchases } from "@/context/PurchasesContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useSafety } from "@/context/SafetyContext";
import { useTasks } from "@/context/TasksContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { getPlannedExpensesTotal, selectNextUpcomingBill } from "@/lib/budgetRules";
import { formatCAD } from "@/lib/formatCAD";
import { buildFundsOverview } from "@/lib/fundsRules";
import { getIdCardExpiry, getIdCardExpiryLabel } from "@/lib/idCardRules";
import { getProfileInitials } from "@/lib/profileRules";
import { calculatePurchaseSummary, filterPurchaseItems } from "@/lib/purchaseRules";
import {
  buildLeaseCountdown,
  formatDaysCountdown,
  getMaintenancePriorityLabel,
  getMaintenanceStatusLabel,
  selectActiveLease,
  sortMaintenanceRequests,
} from "@/lib/renterCareRules";
import {
  countLowStock,
  formatQuantity,
  isLowStock,
  sortConsumablesForSupplies,
} from "@/lib/supplyRules";
import {
  formatLongDate,
  formatShortDate,
  getDueDateLabel,
  getLocalTodayIso,
  selectTodayTasks,
  type EnergyFilter,
} from "@/lib/taskRules";
import { getGreetingName, getGreetingWithName, getTimeOfDayGreeting } from "@/lib/todayRules";
import { formatVehicleDaysLabel, getVehicleReminders } from "@/lib/vehicleRules";
import { getNextPayday, getPaydayCountdownLabel } from "@/lib/workRules";
import { keepwellTokens } from "@/theme/tokens";
import type { IsoDate, TaskRow as TaskRowData } from "@/types/contracts";

/**
 * Today (#2, v1.5 UI "Linen + Sage" dashboard): date micro-label + named
 * greeting + profile avatar, Money Snapshot (Current Funds / Projected
 * Leftover / Next Payday), Focus Today (flat checkable rows with subtle energy
 * dots), Up Next (bill / maintenance / expiries — only what exists), and
 * Supplies Pulse. All values reuse existing pure helpers — no math changes.
 */
export default function TodayScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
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
  const {
    bills,
    expenses,
    currentFunds,
    refreshing: budgetRefreshing,
    error: budgetError,
    refresh: refreshBudget,
  } = useBudget();
  const { items: purchaseItems, refresh: refreshPurchases } = usePurchases();
  const { jobs, refresh: refreshWork } = useWork();
  const { consumables, refresh: refreshConsumables } = useConsumables();
  const { requests, leases, refresh: refreshRenterCare } = useRenterCare();
  const { cards, refresh: refreshIdCards } = useIdCards();
  const { vehicles, refresh: refreshVehicles } = useVehicles();
  const { profile: safetyProfile } = useSafety();

  const [energyFilter, setEnergyFilter] = useState<EnergyFilter>("all");
  const [avatarRefreshKey, setAvatarRefreshKey] = useState(0);
  /** v1.8.1: task being edited (tap a task row to open the Edit Task modal). */
  const [editingTask, setEditingTask] = useState<TaskRowData | null>(null);
  const todayIso = getLocalTodayIso();

  // Refresh the 1-hour avatar signed URL when Today gains focus (e.g. back from Profile).
  useFocusEffect(
    useCallback(() => {
      setAvatarRefreshKey((key) => key + 1);
    }, []),
  );

  // v1.6.0: greeting prefers profiles.preferred_name (onboarding), then full_name.
  const greetingName = getGreetingName(safetyProfile);
  const greeting = getGreetingWithName(getTimeOfDayGreeting(), greetingName);
  const initials = getProfileInitials(
    safetyProfile?.full_name ?? safetyProfile?.preferred_name ?? null,
    user?.email ?? null,
  );
  const dateMicroLabel = formatLongDate(todayIso).toUpperCase();

  // Money Snapshot — identical pure math to Budget -> Fund (no changes).
  const taxSettings = getTaxSettingsFromProfile(safetyProfile);
  const plannedItems = filterPurchaseItems(purchaseItems, "planned", "all");
  const plannedSummary = calculatePurchaseSummary(plannedItems, taxSettings, "estimated");
  const overview = buildFundsOverview({
    currentFunds,
    plannedPurchases: plannedSummary.total,
    plannedExpenses: getPlannedExpensesTotal(expenses),
    bills,
  });
  const paydays = jobs
    .filter((job) => job.is_active)
    .map((job) => getNextPayday(job, todayIso))
    .filter((date): date is IsoDate => date !== null)
    .sort();
  const nextPaydayIso = paydays[0] ?? null;
  const nextPaydayLabel = nextPaydayIso
    ? `${formatShortDate(nextPaydayIso, todayIso)} · ${getPaydayCountdownLabel(nextPaydayIso, todayIso)}`
    : null;

  const { active, completedToday } = selectTodayTasks(tasks, todayIso, energyFilter);
  const hasFilteredOutToday =
    energyFilter !== "all" &&
    active.length === 0 &&
    completedToday.length === 0 &&
    (() => {
      const unfiltered = selectTodayTasks(tasks, todayIso, "all");
      return unfiltered.active.length > 0 || unfiltered.completedToday.length > 0;
    })();

  // Up Next — only items that actually exist (bill, maintenance, expiries).
  const upNextItems: UpNextItem[] = [];
  const nextBill = selectNextUpcomingBill(bills, todayIso);
  if (nextBill) {
    upNextItems.push({
      key: "bill",
      title: `${nextBill.bill.name} · ${formatCAD(nextBill.bill.amount)}`,
      subtitle: `Bill due ${getDueDateLabel(nextBill.dueDate, todayIso)}`,
      tone: "amber",
      icon: "receipt-outline",
      onPress: () => router.push("/budget"),
    });
  }
  const openRequests = sortMaintenanceRequests(
    requests.filter((request) => request.status === "open" || request.status === "in_progress"),
  );
  const nextRequest = openRequests[0] ?? null;
  if (nextRequest) {
    upNextItems.push({
      key: "maintenance",
      title: nextRequest.title,
      subtitle: `${getMaintenanceStatusLabel(nextRequest.status)} · ${getMaintenancePriorityLabel(nextRequest.priority)} priority`,
      tone: nextRequest.priority === "urgent" ? "danger" : "amber",
      icon: "construct-outline",
      onPress: () => router.push("/maintenance"),
    });
  }
  const expiringCard =
    cards
      .map((card) => ({ card, expiry: getIdCardExpiry(card, todayIso) }))
      .filter((entry) => entry.expiry.isExpiringSoon)
      .sort((a, b) => (a.expiry.daysLeft ?? 0) - (b.expiry.daysLeft ?? 0))[0] ?? null;
  if (expiringCard) {
    upNextItems.push({
      key: "id-card",
      title: `${expiringCard.card.label} ${expiringCard.expiry.isExpired ? "expired" : "expiring"}`,
      subtitle: getIdCardExpiryLabel(expiringCard.expiry, todayIso),
      tone: expiringCard.expiry.isExpired ? "danger" : "amber",
      icon: "card-outline",
      onPress: () => router.push("/ids"),
    });
  }
  const activeLease = selectActiveLease(leases, todayIso);
  const leaseCountdown = activeLease ? buildLeaseCountdown(activeLease, todayIso) : null;
  if (
    activeLease &&
    leaseCountdown &&
    leaseCountdown.daysLeft !== null &&
    leaseCountdown.daysLeft <= 90
  ) {
    upNextItems.push({
      key: "lease",
      title: "Lease ending soon",
      subtitle: `${formatDaysCountdown(leaseCountdown.daysLeft)}${
        leaseCountdown.noticeDeadline
          ? ` · notice by ${formatShortDate(leaseCountdown.noticeDeadline, todayIso)}`
          : ""
      }`,
      tone: leaseCountdown.daysLeft < 0 ? "danger" : "amber",
      icon: "home-outline",
      onPress: () => router.push("/lease"),
    });
  }
  const vehicleReminder =
    getVehicleReminders(vehicles, todayIso).find((reminder) => reminder.status !== "upcoming") ??
    null;
  if (vehicleReminder) {
    upNextItems.push({
      key: "vehicle",
      title: `${vehicleReminder.label} · ${vehicleReminder.vehicleName}`,
      subtitle: `${formatShortDate(vehicleReminder.date, todayIso)} · ${formatVehicleDaysLabel(vehicleReminder.daysLeft)}`,
      tone: vehicleReminder.status === "overdue" ? "danger" : "amber",
      icon: "car-outline",
      onPress: () => router.push("/vehicles"),
    });
  }

  // Supplies Pulse — low count + top low items.
  const lowCount = countLowStock(consumables);
  const lowItemLabels = sortConsumablesForSupplies(consumables)
    .filter(isLowStock)
    .slice(0, 3)
    .map((item) => `${item.name} · ${formatQuantity(item.quantity)}`);

  const loadError = error ?? budgetError;

  const handleRefresh = () => {
    setAvatarRefreshKey((key) => key + 1);
    void Promise.all([
      refresh(),
      refreshBudget(),
      refreshPurchases(),
      refreshWork(),
      refreshConsumables(),
      refreshRenterCare(),
      refreshIdCards(),
      refreshVehicles(),
    ]);
  };

  const handleToggle = (task: TaskRowData) => {
    void toggleTask(task).catch(() => undefined);
  };


  return (
    <View className="flex-1 bg-canvas">
      <TodayHeader
        dateMicroLabel={dateMicroLabel}
        greeting={greeting}
        initials={initials}
        avatarPath={safetyProfile?.avatar_url ?? null}
        name={greetingName}
        email={user?.email ?? null}
        avatarRefreshKey={avatarRefreshKey}
        onPressAvatar={() => router.push("/settings/profile")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || budgetRefreshing}
            onRefresh={handleRefresh}
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
          />
        }
      >
        <ConfirmEmailBanner />
        {loadError ? (
          <InlineError
            message={loadError}
            actionLabel="Retry"
            onAction={handleRefresh}
            className="mb-3"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
        ) : null}

        <MoneySnapshotCard
          currentFunds={overview.currentFunds}
          projectedLeftover={overview.projectedLeftover}
          nextPaydayLabel={nextPaydayLabel}
          onPressFunds={() => router.push("/budget")}
          onPressPayday={() => router.push("/work")}
        />

        <View className="mt-6 flex-row items-center justify-between">
          <Text className="font-inter-semibold text-base text-text-primary">
            {t("today.focus")}
          </Text>
          <Text className="font-inter-regular text-xs text-text-secondary">
            {active.length === 1
              ? t("today.taskCount", { count: active.length })
              : t("today.tasksCount", { count: active.length })}
          </Text>
        </View>
        <EnergyFilterBar value={energyFilter} onChange={setEnergyFilter} className="mt-2" />

        {loading && tasks.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          </View>
        ) : active.length > 0 ? (
          <GroupedCard className="mt-3">
            {active.map((task, index) => (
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
        ) : hasFilteredOutToday ? (
          <EmptyState
            icon="options-outline"
            title={t("today.emptyFilterTitle")}
            description={t("today.emptyFilterDesc")}
            actionLabel={t("common.showAll")}
            onAction={() => setEnergyFilter("all")}
            className="py-8"
          />
        ) : (
          <GroupedCard className="mt-3">
            <View className="flex-row items-center px-4 py-4">
              <StatusDot tone="sage" size={8} />
              <View className="ml-3 flex-1">
                <Text className="font-inter-medium text-sm text-text-primary">
                  {t("today.allClear")}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {t("today.allClearDesc")}
                </Text>
              </View>
            </View>
          </GroupedCard>
        )}

        {completedToday.length > 0 ? (
          <>
            <Text className="mb-2 mt-6 font-inter-semibold text-sm text-text-secondary">
              {t("today.doneToday")}
            </Text>
            <GroupedCard>
              {completedToday.map((task, index) => (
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
          </>
        ) : null}


        {upNextItems.length > 0 ? (
          <View className="mt-6">
            <UpNextCard items={upNextItems} />
          </View>
        ) : null}

        <View className="mt-6">
          <SuppliesPulseCard
            lowCount={lowCount}
            lowItemLabels={lowItemLabels}
            onPress={() => router.push("/supplies")}
          />
        </View>
      </ScrollView>

      <TaskFormModal task={editingTask} onClose={() => setEditingTask(null)} />
    </View>
  );
}

