import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { MaintenancePhotoThumb } from "@/components/renter/MaintenancePhotoThumb";
import { MaintenanceRequestFormModal } from "@/components/renter/MaintenanceRequestFormModal";
import {
  EmptyState,
  GroupedCard,
  InlineError,
  ListRow,
  ScreenHeader,
  StatusDot,
  type StatusDotTone,
} from "@/components/ui";
import { useRenterCare } from "@/context/RenterCareContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { goBackOr } from "@/lib/navigation";
import {
  countMaintenanceByStatus,
  filterMaintenanceRequests,
  getMaintenanceCategoryLabel,
  getMaintenancePriorityLabel,
  getMaintenanceStatusLabel,
  selectActiveLease,
  sortMaintenanceRequests,
  type MaintenancePayload,
  type MaintenanceStatusFilter,
} from "@/lib/renterCareRules";
import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";
import { formatShortDate, getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type { MaintenanceRequestRow, MaintenanceStatus } from "@/types/contracts";

const STATUS_DOT: Record<MaintenanceStatus, StatusDotTone> = {
  open: "amber",
  in_progress: "sage",
  resolved: "neutral",
};

const SUMMARY_PILLS: { value: MaintenanceStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

/** Full-size private photo viewer (signed URL through the shared cache). */
function MaintenancePhotoViewer({
  photoPath,
  onClose,
}: {
  photoPath: string | null;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!photoPath) return;
    let active = true;
    setUrl(null);
    setFailed(false);
    getCachedVaultSignedUrl(photoPath, 300)
      .then((signed) => {
        if (active) setUrl(signed);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [photoPath]);

  return (
    <Modal visible={photoPath !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/80 px-4">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close photo preview"
          className="absolute inset-0"
        />
        {photoPath ? (
          <View className="w-full items-center">
            {url ? (
              <Image
                source={{ uri: url }}
                style={{ width: "100%", height: 320, borderRadius: 16 }}
                resizeMode="contain"
                accessibilityLabel="Maintenance photo"
                onError={() => setFailed(true)}
              />
            ) : failed ? (
              <Text className="font-inter-medium text-sm text-white">Photo unavailable</Text>
            ) : (
              <ActivityIndicator color="#FFFFFF" />
            )}
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              className="mt-4 rounded-xl bg-surface px-5 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Close</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

/**
 * Maintenance (#15, v1.5 UI 3): rental repair requests as grouped flat rows
 * (status dot, middot meta, private photo thumbnails) with a compact status
 * filter row, an Add/Edit modal with CalendarDateField dates and up to 6
 * private Vault photos, and a shortcut to the Lease & Condition Log.
 */
export default function MaintenanceScreen() {
  const {
    requests,
    leases,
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
  const [viewerPath, setViewerPath] = useState<string | null>(null);

  const todayIso = getLocalTodayIso();
  const activeLease = selectActiveLease(leases, todayIso);
  const { profile } = useSafety();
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
    <View className="flex-1 bg-canvas">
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
        <GroupedCard>
          <ListRow
            title="Lease & Condition Log"
            subtitle="Key-date countdowns, move-in/out condition log + PDF report"
            divider={false}
            showChevron
            onPress={() => router.push("/lease")}
            accessibilityLabel="Open Lease and Condition Log"
            leading={
              <View className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
                <Ionicons name="home-outline" size={16} color={hearthTokens.colors.primary} />
              </View>
            }
          />
        </GroupedCard>

        <View className="mt-4 flex-row items-center gap-2">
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
                  "flex-1 flex-row items-center justify-center rounded-full border px-2 py-1.5 active:opacity-80",
                  selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                )}
              >
                <Text
                  style={tabularNums}
                  className={cn(
                    "font-inter-semibold text-[13px]",
                    selected ? "text-primary" : "text-text-primary",
                  )}
                >
                  {counts[pill.value]}
                </Text>
                <Text
                  numberOfLines={1}
                  className={cn(
                    "ml-1.5 font-inter-medium text-xs",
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

        <View className="mt-5 flex-row items-center justify-between">
          <Text className="font-inter-semibold text-sm text-text-secondary">Requests</Text>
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
          <GroupedCard className="mt-3">
            {visibleRequests.map((request, index) => {
              const dateParts = [
                formatDateCell("Submitted", request.submitted_date),
                formatDateCell("Scheduled", request.scheduled_date),
                formatDateCell("Resolved", request.resolved_date),
              ].filter((part): part is string => Boolean(part));
              const metaParts = [
                getMaintenanceStatusLabel(request.status),
                getMaintenancePriorityLabel(request.priority),
                getMaintenanceCategoryLabel(request.category),
                request.location_room,
              ].filter((part): part is string => Boolean(part));
              const photoPaths = (request.photo_paths ?? []).filter(
                (path) => path.trim().length > 0,
              );
              return (
                <View
                  key={request.id}
                  className={cn("px-4 py-3", index > 0 && "border-t border-border")}
                >
                  <View className="flex-row items-start">
                    <View className="mr-2.5 mt-1.5">
                      <StatusDot tone={STATUS_DOT[request.status]} size={7} />
                    </View>
                    <View className="flex-1 pr-2">
                      <Text
                        className="font-inter-medium text-sm text-text-primary"
                        numberOfLines={2}
                      >
                        {request.title}
                      </Text>
                      <Text
                        className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                        numberOfLines={1}
                      >
                        {metaParts.join(" · ")}
                      </Text>
                      {dateParts.length > 0 ? (
                        <Text
                          style={tabularNums}
                          className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                          numberOfLines={1}
                        >
                          {dateParts.join(" · ")}
                        </Text>
                      ) : null}
                    </View>
                    <View className="items-end">
                      {request.cost_estimate != null ? (
                        <Text
                          style={tabularNums}
                          className="font-inter-semibold text-sm text-text-primary"
                        >
                          {formatCAD(request.cost_estimate)}
                        </Text>
                      ) : null}
                      <Pressable
                        onPress={() => openEditForm(request)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${request.title}`}
                        hitSlop={6}
                        className={cn(
                          "h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary",
                          request.cost_estimate != null && "mt-1",
                        )}
                      >
                        <Ionicons
                          name="pencil-outline"
                          size={15}
                          color={hearthTokens.colors.textSecondary}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {request.description ? (
                    <Text
                      className="mt-1.5 font-inter-regular text-xs text-text-secondary"
                      numberOfLines={2}
                    >
                      {request.description}
                    </Text>
                  ) : null}

                  {request.landlord_contact ? (
                    <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                      Landlord: {request.landlord_contact}
                    </Text>
                  ) : null}

                  {photoPaths.length > 0 ? (
                    <View className="mt-2 flex-row flex-wrap gap-2">
                      {photoPaths.map((path) => (
                        <MaintenancePhotoThumb
                          key={path}
                          photoPath={path}
                          size={56}
                          onPress={() => setViewerPath(path)}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </GroupedCard>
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
            description="Log a repair request — category, priority, key dates, photos, landlord contact, and cost estimate stay in one place."
            actionLabel="New request"
            onAction={openAddForm}
            className="py-8"
          />
        )}
      </ScrollView>

      <MaintenancePhotoViewer photoPath={viewerPath} onClose={() => setViewerPath(null)} />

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
        landlord={{
          email: activeLease?.landlord_email ?? null,
          name: activeLease?.landlord_name ?? null,
          propertyLabel: activeLease?.property_label ?? null,
        }}
        sender={{
          name: profile?.full_name ?? null,
          email: profile?.email ?? null,
          phone: profile?.phone ?? null,
        }}
      />
    </View>
  );
}

