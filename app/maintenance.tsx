import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { MaintenanceRequestFormModal } from "@/components/renter/MaintenanceRequestFormModal";
import {
  Badge,
  Card,
  EmptyState,
  InlineError,
  ScreenHeader,
  type BadgeTone,
} from "@/components/ui";
import { useRenterCare } from "@/context/RenterCareContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { goBackOr } from "@/lib/navigation";
import {
  countMaintenanceByStatus,
  filterMaintenanceRequests,
  getMaintenanceCategoryLabel,
  getMaintenancePriorityLabel,
  getMaintenanceStatusLabel,
  sortMaintenanceRequests,
  type MaintenancePayload,
  type MaintenanceStatusFilter,
} from "@/lib/renterCareRules";
import { formatShortDate, getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type {
  MaintenancePriority,
  MaintenanceRequestRow,
  MaintenanceStatus,
} from "@/types/contracts";

const PRIORITY_TONE: Record<MaintenancePriority, BadgeTone> = {
  low: "neutral",
  normal: "primary",
  urgent: "error",
};

const STATUS_TONE: Record<MaintenanceStatus, BadgeTone> = {
  open: "warning",
  in_progress: "primary",
  resolved: "success",
};

const SUMMARY_PILLS: { value: MaintenanceStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

/**
 * Maintenance (#15, v1.3): rental repair requests with summary pills
 * (Open / In Progress / Resolved), clean request cards with priority/status
 * badges + key dates, an Add/Edit modal (CalendarDateField for every date),
 * and a shortcut to the Lease & Condition Log.
 */
export default function MaintenanceScreen() {
  const {
    requests,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createRequest,
    updateRequest,
    deleteRequest,
  } = useRenterCare();

  const [statusFilter, setStatusFilter] = useState<MaintenanceStatusFilter>("all");
  const [formVisible, setFormVisible] = useState(false);
  const [editingRequest, setEditingRequest] = useState<MaintenanceRequestRow | null>(null);

  const todayIso = getLocalTodayIso();
  const counts = useMemo(() => countMaintenanceByStatus(requests), [requests]);
  const visibleRequests = useMemo(
    () => sortMaintenanceRequests(filterMaintenanceRequests(requests, statusFilter)),
    [requests, statusFilter],
  );

  const openAddForm = () => {
    setEditingRequest(null);
    setFormVisible(true);
  };

  const openEditForm = (request: MaintenanceRequestRow) => {
    setEditingRequest(request);
    setFormVisible(true);
  };

  const handleSubmit = async (payload: MaintenancePayload, requestId: string | null) => {
    if (requestId) {
      await updateRequest(requestId, payload);
    } else {
      await createRequest(payload);
    }
  };

  const handleDelete = async (request: MaintenanceRequestRow) => {
    await deleteRequest(request.id);
  };

  const formatDateCell = (label: string, iso: string | null): string | null =>
    iso ? `${label} ${formatShortDate(iso, todayIso)}` : null;

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Maintenance"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={
          <Pressable
            onPress={() => router.push("/lease")}
            accessibilityRole="button"
            accessibilityLabel="Open Lease and Condition Log"
            className="flex-row items-center rounded-full border border-primary bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Ionicons name="home-outline" size={14} color={hearthTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-xs text-primary">Lease &amp; Log</Text>
          </Pressable>
        }
      />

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
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        <Card onPress={() => router.push("/lease")} accessibilityLabel="Open Lease and Condition Log">
          <View className="flex-row items-center">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
              <Ionicons
                name="home-outline"
                size={20}
                color={hearthTokens.colors.primary}
              />
            </View>
            <View className="flex-1 pr-2">
              <Text className="font-inter-semibold text-base text-text-primary">
                Lease &amp; Condition Log
              </Text>
              <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                Key-date countdowns, move-in/out condition log + PDF report
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={hearthTokens.colors.textSecondary}
            />
          </View>
        </Card>

        <View className="mt-4 flex-row gap-2">
          {SUMMARY_PILLS.map((pill) => {
            const selected = statusFilter === pill.value;
            return (
              <Pressable
                key={pill.value}
                onPress={() =>
                  setStatusFilter((current) => (current === pill.value ? "all" : pill.value))
                }
                accessibilityRole="button"
                accessibilityLabel={`Filter ${pill.label} requests`}
                accessibilityState={{ selected }}
                className={cn(
                  "flex-1 items-center rounded-xl border px-2 py-2 active:opacity-80",
                  selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-bold text-lg",
                    selected ? "text-primary" : "text-text-primary",
                  )}
                >
                  {counts[pill.value]}
                </Text>
                <Text
                  numberOfLines={1}
                  className={cn(
                    "font-inter-medium text-[11px]",
                    selected ? "text-primary" : "text-text-secondary",
                  )}
                >
                  {pill.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {statusFilter !== "all" ? (
          <Pressable
            onPress={() => setStatusFilter("all")}
            accessibilityRole="button"
            accessibilityLabel="Show all maintenance requests"
            className="mt-2 self-start py-1 active:opacity-70"
          >
            <Text className="font-inter-semibold text-xs text-primary">
              Showing {getMaintenanceStatusLabel(statusFilter)} · Show all ({counts.total})
            </Text>
          </Pressable>
        ) : null}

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

        <View className="mt-4 flex-row items-center justify-between">
          <Text className="font-inter-bold text-lg text-text-primary">Requests</Text>
          <Pressable
            onPress={openAddForm}
            accessibilityRole="button"
            accessibilityLabel="New maintenance request"
            className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
          >
            <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
            <Text className="ml-0.5 font-inter-semibold text-sm text-white">New request</Text>
          </Pressable>
        </View>

        {loading && requests.length === 0 ? (
          <View className="items-center py-8">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : visibleRequests.length > 0 ? (
          <View className="mt-3 gap-3">
            {visibleRequests.map((request) => {
              const dateParts = [
                formatDateCell("Submitted", request.submitted_date),
                formatDateCell("Scheduled", request.scheduled_date),
                formatDateCell("Resolved", request.resolved_date),
              ].filter((part): part is string => Boolean(part));
              return (
                <Card key={request.id}>
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="font-inter-semibold text-base text-text-primary">
                        {request.title}
                      </Text>
                      <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
                        <Badge
                          label={getMaintenanceStatusLabel(request.status)}
                          tone={STATUS_TONE[request.status]}
                        />
                        <Badge
                          label={getMaintenancePriorityLabel(request.priority)}
                          tone={PRIORITY_TONE[request.priority]}
                        />
                        <Badge
                          label={getMaintenanceCategoryLabel(request.category)}
                          tone="neutral"
                        />
                      </View>
                    </View>
                    <Pressable
                      onPress={() => openEditForm(request)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${request.title}`}
                      hitSlop={6}
                      className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                    >
                      <Ionicons
                        name="pencil-outline"
                        size={16}
                        color={hearthTokens.colors.textSecondary}
                      />
                    </Pressable>
                  </View>

                  {request.location_room ? (
                    <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                      Room: {request.location_room}
                    </Text>
                  ) : null}

                  {request.description ? (
                    <Text
                      className="mt-1.5 font-inter-regular text-sm text-text-primary"
                      numberOfLines={3}
                    >
                      {request.description}
                    </Text>
                  ) : null}

                  {dateParts.length > 0 ? (
                    <Text className="mt-2 font-inter-medium text-xs text-text-secondary">
                      {dateParts.join(" · ")}
                    </Text>
                  ) : null}

                  {request.landlord_contact ? (
                    <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                      Landlord: {request.landlord_contact}
                    </Text>
                  ) : null}

                  {request.cost_estimate != null ? (
                    <Text className="mt-1 font-inter-semibold text-xs text-text-primary">
                      Est. cost {formatCAD(request.cost_estimate)}
                    </Text>
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : requests.length > 0 ? (
          <EmptyState
            icon="funnel-outline"
            title={`No ${
              statusFilter === "all" ? "" : getMaintenanceStatusLabel(statusFilter).toLowerCase()
            } requests`}
            description="Try another status pill."
            actionLabel="Show all"
            onAction={() => setStatusFilter("all")}
            className="py-8"
          />
        ) : (
          <EmptyState
            icon="construct-outline"
            title="No maintenance requests yet"
            description="Log a repair request — category, priority, key dates, landlord contact, and cost estimate stay in one place."
            actionLabel="New request"
            onAction={openAddForm}
            className="py-8"
          />
        )}
      </ScrollView>

      <MaintenanceRequestFormModal
        visible={formVisible}
        request={editingRequest}
        todayIso={todayIso}
        onClose={() => {
          setFormVisible(false);
          setEditingRequest(null);
        }}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </View>
  );
}

