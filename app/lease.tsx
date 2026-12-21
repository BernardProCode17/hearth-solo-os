import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { ConditionLogFormModal } from "@/components/renter/ConditionLogFormModal";
import { ConditionPhotoThumb } from "@/components/renter/ConditionPhotoThumb";
import { LeaseFormModal } from "@/components/renter/LeaseFormModal";
import {
  Badge,
  Card,
  EmptyState,
  InlineError,
  ScreenHeader,
  SegmentedControl,
  type BadgeTone,
} from "@/components/ui";
import { useRenterCare } from "@/context/RenterCareContext";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { goBackOr } from "@/lib/navigation";
import { exportHtmlToPdf } from "@/lib/pdfExport";
import {
  buildConditionReportHtml,
  buildLeaseCountdown,
  countConditionLogs,
  getConditionRatingLabel,
  getInsuranceRenewalLabel,
  getLeaseDaysLabel,
  getNoticeDeadlineLabel,
  groupConditionLogsByRoom,
  selectActiveLease,
  sortLeasesForDisplay,
  type ConditionPayload,
  type LeasePayload,
} from "@/lib/renterCareRules";
import { formatShortDate, getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type {
  ConditionLogRow,
  ConditionLogType,
  ConditionRating,
  LeaseProfileRow,
} from "@/types/contracts";

const RATING_TONE: Record<ConditionRating, BadgeTone> = {
  excellent: "success",
  good: "primary",
  fair: "warning",
  damaged: "error",
};

/**
 * Lease & Condition Log (#16, v1.3): lease & key-date countdown card (days left
 * on lease, notice-to-vacate deadline = lease_end - notice_days_before,
 * renter's insurance renewal countdown, deposit, landlord contact), plus the
 * Move-In / Move-Out Deposit Protector condition log (room-by-room cards with
 * rating, notes, private-vault dated photo + signed-URL preview) and an
 * Export Report (PDF / Share) action.
 */
export default function LeaseScreen() {
  const {
    leases,
    conditionLogs,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createLease,
    updateLease,
    deleteLease,
    createConditionLog,
    updateConditionLog,
    deleteConditionLog,
  } = useRenterCare();

  const [activeLogType, setActiveLogType] = useState<ConditionLogType>("move_in");
  const [leaseFormVisible, setLeaseFormVisible] = useState(false);
  const [editingLease, setEditingLease] = useState<LeaseProfileRow | null>(null);
  const [logFormVisible, setLogFormVisible] = useState(false);
  const [editingLog, setEditingLog] = useState<ConditionLogRow | null>(null);
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const todayIso = getLocalTodayIso();
  const sortedLeases = useMemo(() => sortLeasesForDisplay(leases), [leases]);
  const activeLease = useMemo(() => selectActiveLease(leases, todayIso), [leases, todayIso]);
  const countdown = useMemo(
    () => (activeLease ? buildLeaseCountdown(activeLease, todayIso) : null),
    [activeLease, todayIso],
  );
  const historicalLeases = useMemo(
    () => sortedLeases.filter((lease) => lease.id !== activeLease?.id),
    [sortedLeases, activeLease?.id],
  );
  const logCounts = useMemo(() => countConditionLogs(conditionLogs), [conditionLogs]);
  const roomGroups = useMemo(
    () => groupConditionLogsByRoom(conditionLogs, activeLogType),
    [conditionLogs, activeLogType],
  );

  const formatDate = (iso: string | null | undefined): string =>
    iso ? formatShortDate(iso, todayIso) : "Not set";

  const openAddLease = () => {
    setEditingLease(null);
    setLeaseFormVisible(true);
  };

  const openEditLease = (lease: LeaseProfileRow) => {
    setEditingLease(lease);
    setLeaseFormVisible(true);
  };

  const handleLeaseSubmit = async (payload: LeasePayload, leaseId: string | null) => {
    if (leaseId) {
      await updateLease(leaseId, payload);
    } else {
      await createLease(payload);
    }
  };

  const handleLeaseDelete = async (lease: LeaseProfileRow) => {
    await deleteLease(lease.id);
  };

  const openAddLog = () => {
    setEditingLog(null);
    setLogFormVisible(true);
  };

  const openEditLog = (log: ConditionLogRow) => {
    setEditingLog(log);
    setLogFormVisible(true);
  };

  const handleLogSubmit = async (payload: ConditionPayload, logId: string | null) => {
    if (logId) {
      await updateConditionLog(logId, payload);
    } else {
      await createConditionLog(payload);
    }
  };

  const handleLogDelete = async (log: ConditionLogRow) => {
    await deleteConditionLog(log.id);
  };

  const handleConfirmDeleteLog = (logId: string) => {
    setConfirmDeleteLogId(null);
    void deleteConditionLog(logId).catch(() => undefined);
  };

  const handleExportReport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportNotice(null);
    try {
      const html = buildConditionReportHtml({
        lease: activeLease,
        logs: conditionLogs,
        todayIso,
        generatedAt: new Date(),
      });
      const result = await exportHtmlToPdf(html, "Export Condition Report");
      setExportNotice(
        result.method === "share"
          ? "Condition report PDF ready to share."
          : "Condition report opened — save it as a PDF.",
      );
    } catch (exportFailure) {
      setExportError(
        exportFailure instanceof Error
          ? exportFailure.message
          : "Could not export the condition report. Please try again.",
      );
    } finally {
      setExporting(false);
    }
  };

  const openLink = (url: string) => {
    void Linking.openURL(url).catch(() => undefined);
  };

  const leaseDaysTone =
    countdown?.daysLeft === null || countdown === null
      ? "text-text-primary"
      : countdown.isExpired
        ? "text-error"
        : countdown.daysLeft <= 30
          ? "text-warning"
          : "text-text-primary";
  const noticeTone =
    countdown?.daysUntilNotice === null || countdown === null
      ? "text-text-primary"
      : countdown.noticePassed
        ? "text-error"
        : countdown.daysUntilNotice <= 14
          ? "text-warning"
          : "text-text-primary";
  const insuranceTone =
    countdown?.insuranceDaysLeft === null || countdown === null
      ? "text-text-primary"
      : countdown.insuranceDaysLeft < 0
        ? "text-error"
        : countdown.insuranceDaysLeft <= 30
          ? "text-warning"
          : "text-text-primary";

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Lease & Condition Log" backLabel="More" onBack={() => goBackOr("/more")} />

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
        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mb-3"
          />
        ) : null}
        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
        ) : null}

        <View className="flex-row items-center justify-between">
          <Text className="font-inter-bold text-lg text-text-primary">Lease &amp; key dates</Text>
          <Pressable
            onPress={activeLease ? () => openEditLease(activeLease) : openAddLease}
            accessibilityRole="button"
            accessibilityLabel={activeLease ? "Edit active lease" : "Add lease"}
            className="flex-row items-center rounded-full border border-primary bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Ionicons
              name={activeLease ? "pencil-outline" : "add"}
              size={14}
              color={hearthTokens.colors.primary}
            />
            <Text className="ml-1 font-inter-semibold text-sm text-primary">
              {activeLease ? "Edit lease" : "Add lease"}
            </Text>
          </Pressable>
        </View>

        {loading && leases.length === 0 ? (
          <View className="items-center py-8">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : countdown && activeLease ? (
          <Card className="mt-3">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-2">
                <Text className="font-inter-semibold text-base text-text-primary">
                  {activeLease.property_label ?? "Current lease"}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {formatDate(activeLease.lease_start)} – {formatDate(activeLease.lease_end)}
                </Text>
              </View>
              <Badge
                label={countdown.isExpired ? "Ended" : "Active"}
                tone={countdown.isExpired ? "neutral" : "success"}
              />
            </View>

            <View className="mt-3 flex-row border-t border-border pt-3">
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  Days left on lease
                </Text>
                <Text style={tabularNums} className={cn("mt-1 font-inter-bold text-base", leaseDaysTone)}>
                  {getLeaseDaysLabel(countdown)}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  Ends {formatDate(countdown.leaseEnd)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  Notice-to-vacate deadline
                </Text>
                <Text style={tabularNums} className={cn("mt-1 font-inter-bold text-base", noticeTone)}>
                  {formatDate(countdown.noticeDeadline)}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {getNoticeDeadlineLabel(countdown)} · {countdown.noticeDaysBefore} days before end
                </Text>
              </View>
            </View>

            <View className="mt-3 flex-row">
              <View className="flex-1 pr-2">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  Renter&apos;s insurance renewal
                </Text>
                <Text style={tabularNums} className={cn("mt-1 font-inter-bold text-base", insuranceTone)}>
                  {formatDate(countdown.insuranceRenewalDate)}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {getInsuranceRenewalLabel(countdown)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">Deposit</Text>
                <Text style={tabularNums} className="mt-1 font-inter-bold text-base text-text-primary">
                  {countdown.depositAmount != null
                    ? formatCAD(countdown.depositAmount)
                    : "Not set"}
                </Text>
              </View>
            </View>

            {activeLease.landlord_name || activeLease.landlord_phone || activeLease.landlord_email ? (
              <View className="mt-3 rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  Landlord contact
                </Text>
                {activeLease.landlord_name ? (
                  <Text className="mt-1 font-inter-semibold text-sm text-text-primary">
                    {activeLease.landlord_name}
                  </Text>
                ) : null}
                {activeLease.landlord_phone ? (
                  <Pressable
                    onPress={() =>
                      openLink(`tel:${activeLease.landlord_phone?.replace(/[^+\d]/g, "") ?? ""}`)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Call landlord ${activeLease.landlord_phone}`}
                    className="mt-1 flex-row items-center active:opacity-70"
                  >
                    <Ionicons
                      name="call-outline"
                      size={14}
                      color={hearthTokens.colors.primary}
                    />
                    <Text className="ml-1.5 font-inter-medium text-sm text-primary">
                      {activeLease.landlord_phone}
                    </Text>
                  </Pressable>
                ) : null}
                {activeLease.landlord_email ? (
                  <Pressable
                    onPress={() => openLink(`mailto:${activeLease.landlord_email ?? ""}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Email landlord ${activeLease.landlord_email}`}
                    className="mt-1 flex-row items-center active:opacity-70"
                  >
                    <Ionicons
                      name="mail-outline"
                      size={14}
                      color={hearthTokens.colors.primary}
                    />
                    <Text className="ml-1.5 font-inter-medium text-sm text-primary">
                      {activeLease.landlord_email}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {activeLease.notes ? (
              <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                {activeLease.notes}
              </Text>
            ) : null}
          </Card>
        ) : (
          <Card className="mt-3">
            <Text className="font-inter-medium text-sm text-text-primary">No active lease</Text>
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Add your lease to see days left, the notice-to-vacate deadline, insurance renewal,
              and deposit.
            </Text>
            <Pressable
              onPress={openAddLease}
              accessibilityRole="button"
              accessibilityLabel="Add lease"
              className="mt-3 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80"
            >
              <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
              <Text className="ml-1.5 font-inter-semibold text-sm text-white">Add lease</Text>
            </Pressable>
          </Card>
        )}

        {historicalLeases.length > 0 ? (
          <>
            <Text className="mt-5 font-inter-semibold text-sm text-text-secondary">
              Lease history
            </Text>
            <View className="mt-2 gap-2">
              {historicalLeases.map((lease) => (
                <Card
                  key={lease.id}
                  onPress={() => openEditLease(lease)}
                  accessibilityLabel={`Edit lease ${lease.property_label ?? ""}`}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="font-inter-medium text-sm text-text-primary">
                        {lease.property_label ?? "Lease"}
                      </Text>
                      <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                        {formatDate(lease.lease_start)} – {formatDate(lease.lease_end)}
                        {lease.deposit_amount != null
                          ? ` · Deposit ${formatCAD(lease.deposit_amount)}`
                          : ""}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={hearthTokens.colors.textSecondary}
                    />
                  </View>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        <View className="mt-6 flex-row items-center justify-between">
          <Text className="font-inter-bold text-lg text-text-primary">Condition log</Text>
          <Pressable
            onPress={openAddLog}
            accessibilityRole="button"
            accessibilityLabel="Add room condition"
            className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
          >
            <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
            <Text className="ml-0.5 font-inter-semibold text-sm text-white">Add room</Text>
          </Pressable>
        </View>
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Move-In / Move-Out Deposit Protector — room-by-room ratings, notes, and dated photos.
        </Text>

        <SegmentedControl
          className="mt-3"
          options={[
            { value: "move_in", label: `Move-In (${logCounts.move_in})` },
            { value: "move_out", label: `Move-Out (${logCounts.move_out})` },
          ]}
          value={activeLogType}
          onChange={setActiveLogType}
        />

        <Pressable
          onPress={() => void handleExportReport()}
          disabled={exporting}
          accessibilityRole="button"
          accessibilityLabel="Export condition report"
          className={cn(
            "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
            exporting && "opacity-60",
          )}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
          ) : (
            <Ionicons
              name="document-text-outline"
              size={16}
              color={hearthTokens.colors.primary}
            />
          )}
          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
            {exporting ? "Preparing report…" : "Export Report (PDF / Share)"}
          </Text>
        </Pressable>
        {exportNotice ? (
          <Text className="mt-2 font-inter-semibold text-xs text-success">{exportNotice}</Text>
        ) : null}
        {exportError ? <InlineError message={exportError} className="mt-2" /> : null}

        {loading && conditionLogs.length === 0 ? (
          <View className="items-center py-8">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : roomGroups.length > 0 ? (
          <View className="mt-3 gap-3">
            {roomGroups.map((group) => (
              <Card key={group.roomName.toLowerCase()}>
                <Text className="font-inter-semibold text-base text-text-primary">
                  {group.roomName}
                </Text>
                {group.entries.map((entry) => (
                  <View key={entry.id} className="mt-2 border-t border-border pt-2">
                    <View className="flex-row items-start justify-between">
                      <View className="flex-1 pr-2">
                        <View className="flex-row flex-wrap items-center gap-1.5">
                          <Badge
                            label={getConditionRatingLabel(entry.condition_rating)}
                            tone={RATING_TONE[entry.condition_rating]}
                          />
                          <Text className="font-inter-regular text-xs text-text-secondary">
                            {formatDate(entry.logged_date)}
                          </Text>
                        </View>
                        {entry.notes ? (
                          <Text
                            className="mt-1 font-inter-regular text-sm text-text-primary"
                            numberOfLines={4}
                          >
                            {entry.notes}
                          </Text>
                        ) : null}
                      </View>
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => openEditLog(entry)}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${group.roomName} condition`}
                          hitSlop={6}
                          className="h-8 w-8 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                        >
                          <Ionicons
                            name="pencil-outline"
                            size={14}
                            color={hearthTokens.colors.textSecondary}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => setConfirmDeleteLogId(entry.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${group.roomName} condition`}
                          hitSlop={6}
                          className="h-8 w-8 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                        >
                          <Ionicons
                            name="trash-outline"
                            size={14}
                            color={hearthTokens.colors.textSecondary}
                          />
                        </Pressable>
                      </View>
                    </View>

                    {entry.photo_path ? (
                      <View className="mt-2">
                        <ConditionPhotoThumb photoPath={entry.photo_path} size={96} />
                      </View>
                    ) : null}

                    {confirmDeleteLogId === entry.id ? (
                      <View className="mt-2 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                        <Text className="flex-1 font-inter-medium text-xs text-error">
                          Delete this entry and its photo?
                        </Text>
                        <Pressable
                          onPress={() => setConfirmDeleteLogId(null)}
                          accessibilityRole="button"
                          accessibilityLabel="Keep condition entry"
                          className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                        >
                          <Text className="font-inter-semibold text-xs text-text-primary">
                            Keep
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleConfirmDeleteLog(entry.id)}
                          accessibilityRole="button"
                          accessibilityLabel="Confirm delete condition entry"
                          className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                        >
                          <Text className="font-inter-semibold text-xs text-white">Delete</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                ))}
              </Card>
            ))}
          </View>
        ) : (
          <EmptyState
            icon="camera-outline"
            title={`No ${activeLogType === "move_in" ? "Move-In" : "Move-Out"} entries yet`}
            description="Add a room-by-room condition card — ratings, notes, and dated photos protect your deposit."
            actionLabel="Add room"
            onAction={openAddLog}
            className="py-8"
          />
        )}

        <Text className="mt-4 font-inter-regular text-xs text-text-secondary">
          Photos stay private in your Vault. The exported report lists each room with a “photo on
          file” note.
        </Text>
      </ScrollView>

      <LeaseFormModal
        visible={leaseFormVisible}
        lease={editingLease}
        onClose={() => {
          setLeaseFormVisible(false);
          setEditingLease(null);
        }}
        onSubmit={handleLeaseSubmit}
        onDelete={handleLeaseDelete}
      />

      <ConditionLogFormModal
        visible={logFormVisible}
        log={editingLog}
        defaultLogType={activeLogType}
        defaultLeaseId={activeLease?.id ?? null}
        todayIso={todayIso}
        onClose={() => {
          setLogFormVisible(false);
          setEditingLog(null);
        }}
        onSubmit={handleLogSubmit}
        onDelete={handleLogDelete}
      />
    </View>
  );
}




