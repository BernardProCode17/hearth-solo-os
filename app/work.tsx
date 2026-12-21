import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { Badge, Card, EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { JobFormModal } from "@/components/work/JobFormModal";
import { LogShiftModal } from "@/components/work/LogShiftModal";
import { WorkSummaryCards } from "@/components/work/WorkSummaryCards";
import { useSafety } from "@/context/SafetyContext";
import { useWork } from "@/context/WorkContext";
import { formatCAD } from "@/lib/formatCAD";
import { goBackOr } from "@/lib/navigation";
import { formatShortDate, getLocalTodayIso } from "@/lib/taskRules";
import {
  buildWorkSummary,
  formatHours,
  formatPaySummary,
  formatPercentValue,
  getJobTypeLabel,
  getNextPayday,
  getShiftPaidHours,
  selectRecentShifts,
  sortJobsForWork,
  type JobPayload,
  type ShiftPayload,
} from "@/lib/workRules";
import { hearthTokens } from "@/theme/tokens";
import type { JobRow, WorkShiftRow } from "@/types/contracts";
import { cn } from "@/lib/cn";

/**
 * Work & Income Tracker (#14, v1.2): multi-job list (full-time, part-time,
 * gig/side jobs) with editable tax/deduction estimates prefilled from the
 * Profile province, a fast Log Shift modal, and a summary header across ALL
 * active jobs (next payday + this month's hours, gross, deductions & net).
 * Budget → ExIn reads this month's estimated income from the same data.
 */
export default function WorkScreen() {
  const params = useLocalSearchParams<{ log?: string }>();
  const logParam = Array.isArray(params.log) ? params.log[0] : params.log;

  const { profile } = useSafety();
  const {
    jobs,
    shifts,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createJob,
    updateJob,
    setJobActive,
    createShift,
    updateShift,
    deleteShift,
  } = useWork();

  const [jobModalVisible, setJobModalVisible] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRow | null>(null);
  const [shiftModalVisible, setShiftModalVisible] = useState(false);
  const [editingShift, setEditingShift] = useState<WorkShiftRow | null>(null);
  const autoLogHandled = useRef(false);

  const todayIso = getLocalTodayIso();
  const regionCode = profile?.region_code ?? null;

  const summary = useMemo(
    () => buildWorkSummary({ jobs, shifts, todayIso }),
    [jobs, shifts, todayIso],
  );
  const activeJobs = useMemo(() => sortJobsForWork(jobs.filter((job) => job.is_active)), [jobs]);
  const archivedJobs = useMemo(() => sortJobsForWork(jobs.filter((job) => !job.is_active)), [jobs]);
  const recentShifts = useMemo(() => selectRecentShifts(shifts, jobs, 12), [shifts, jobs]);
  const breakdownByJob = useMemo(
    () => new Map(summary.perJob.map((row) => [row.jobId, row])),
    [summary.perJob],
  );

  // Active jobs + the edited shift's own job (so archived-job shifts stay editable).
  const shiftModalJobs = useMemo(() => {
    const editable = jobs.filter((job) => job.is_active);
    if (editingShift && !editable.some((job) => job.id === editingShift.job_id)) {
      const ownJob = jobs.find((job) => job.id === editingShift.job_id);
      if (ownJob) return [...editable, ownJob];
    }
    return editable;
  }, [jobs, editingShift]);

  const openAddJob = useCallback(() => {
    setEditingJob(null);
    setJobModalVisible(true);
  }, []);

  const openEditJob = useCallback((job: JobRow) => {
    setEditingJob(job);
    setJobModalVisible(true);
  }, []);

  const openLogShift = useCallback(() => {
    if (activeJobs.length === 0) {
      setEditingJob(null);
      setJobModalVisible(true);
      return;
    }
    setEditingShift(null);
    setShiftModalVisible(true);
  }, [activeJobs.length]);

  const openEditShift = useCallback((shift: WorkShiftRow) => {
    setEditingShift(shift);
    setShiftModalVisible(true);
  }, []);

  // ExIn shortcut ("Log shift") passes ?log=1 → open the Log Shift modal once.
  useEffect(() => {
    if (logParam !== "1" || autoLogHandled.current) return;
    if (loading) return;
    autoLogHandled.current = true;
    if (activeJobs.length > 0) {
      setEditingShift(null);
      setShiftModalVisible(true);
    } else {
      setEditingJob(null);
      setJobModalVisible(true);
    }
  }, [logParam, loading, activeJobs.length]);

  const handleJobSubmit = async (payload: JobPayload, jobId: string | null) => {
    if (jobId) {
      await updateJob(jobId, payload);
    } else {
      await createJob(payload);
    }
  };

  const handleShiftSubmit = async (payload: ShiftPayload, shiftId: string | null) => {
    if (shiftId) {
      await updateShift(shiftId, payload);
    } else {
      await createShift(payload);
    }
  };

  const handleShiftDelete = async (shift: WorkShiftRow) => {
    await deleteShift(shift.id);
  };

  const handleToggleActive = (job: JobRow) => {
    void setJobActive(job.id, !job.is_active).catch(() => undefined);
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Work" backLabel="More" onBack={() => goBackOr("/more")} />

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
          <InlineError
            message={actionError}
            onDismiss={clearActionError}
            className="mb-3"
          />
        ) : null}

        {loading && jobs.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : jobs.length === 0 ? (
          <EmptyState
            icon="briefcase-outline"
            title="No jobs yet"
            description="Add your full-time, part-time, or gig jobs to estimate income, track shifts, and see your next payday."
            actionLabel="Add job"
            onAction={openAddJob}
            className="py-10"
          />
        ) : (
          <>
            {activeJobs.length > 0 ? (
              <WorkSummaryCards summary={summary} todayIso={todayIso} />
            ) : null}

            <View className="mt-6 flex-row items-center justify-between">
              <Text className="font-inter-bold text-lg text-text-primary">Jobs</Text>
              <Pressable
                onPress={openAddJob}
                accessibilityRole="button"
                accessibilityLabel="Add job"
                className="flex-row items-center rounded-full border border-primary bg-surface px-3 py-1.5 active:opacity-80"
              >
                <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
                <Text className="ml-1 font-inter-semibold text-sm text-primary">Add job</Text>
              </Pressable>
            </View>

            <View className="mt-2 gap-3">
              {activeJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  todayIso={todayIso}
                  monthNet={breakdownByJob.get(job.id)?.net}
                  onEdit={() => openEditJob(job)}
                  onToggleActive={() => handleToggleActive(job)}
                />
              ))}
            </View>

            {archivedJobs.length > 0 ? (
              <>
                <Text className="mt-6 font-inter-semibold text-sm text-text-secondary">
                  Archived jobs
                </Text>
                <View className="mt-2 gap-3">
                  {archivedJobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      todayIso={todayIso}
                      monthNet={undefined}
                      onEdit={() => openEditJob(job)}
                      onToggleActive={() => handleToggleActive(job)}
                    />
                  ))}
                </View>
              </>
            ) : null}

            <View className="mt-6 flex-row items-center justify-between">
              <Text className="font-inter-bold text-lg text-text-primary">Shifts</Text>
              <Pressable
                onPress={openLogShift}
                accessibilityRole="button"
                accessibilityLabel="Log shift"
                className="flex-row items-center rounded-full bg-primary px-3.5 py-1.5 active:opacity-80"
              >
                <Ionicons name="add" size={16} color={hearthTokens.colors.surface} />
                <Text className="ml-1 font-inter-semibold text-sm text-white">Log shift</Text>
              </Pressable>
            </View>

            {recentShifts.length > 0 ? (
              <Card className="mt-3 p-0">
                {recentShifts.map((entry, index) => {
                  const shiftExtras: string[] = [];
                  if ((entry.shift.break_minutes ?? 0) > 0) {
                    shiftExtras.push(`${entry.shift.break_minutes}m break`);
                  }
                  if (entry.shift.left_early) {
                    const earlyMinutes = entry.shift.left_early_minutes ?? 0;
                    shiftExtras.push(earlyMinutes > 0 ? `left ${earlyMinutes}m early` : "left early");
                  }
                  return (
                    <Pressable
                      key={entry.shift.id}
                      onPress={() => openEditShift(entry.shift)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit shift at ${entry.jobName} on ${entry.shift.work_date}`}
                      className={cn(
                        "flex-row items-center px-4 py-3 active:bg-surface-secondary",
                        index > 0 && "border-t border-border",
                      )}
                    >
                      <View className="flex-1 pr-2">
                        <Text
                          className="font-inter-semibold text-sm text-text-primary"
                          numberOfLines={1}
                        >
                          {entry.jobName}
                          {entry.jobArchived ? " (archived)" : ""}
                        </Text>
                        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                          {formatShortDate(entry.shift.work_date, todayIso)} ·{" "}
                          {formatHours(getShiftPaidHours(entry.shift))} paid
                          {shiftExtras.length > 0 ? ` · ${shiftExtras.join(" · ")}` : ""}
                          {entry.shift.notes ? ` · ${entry.shift.notes}` : ""}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={hearthTokens.colors.textSecondary}
                      />
                    </Pressable>
                  );
                })}
              </Card>
            ) : (
              <Card className="mt-3">
                <Text className="font-inter-medium text-sm text-text-primary">
                  No shifts logged yet
                </Text>
                <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                  Tap Log shift to record days or hours worked — they power your this-month
                  income estimate in Budget → ExIn.
                </Text>
              </Card>
            )}
          </>
        )}
      </ScrollView>

      <JobFormModal
        visible={jobModalVisible}
        job={editingJob}
        regionCode={regionCode}
        onClose={() => setJobModalVisible(false)}
        onSubmit={handleJobSubmit}
      />

      <LogShiftModal
        visible={shiftModalVisible}
        shift={editingShift}
        jobs={shiftModalJobs}
        todayIso={todayIso}
        onClose={() => setShiftModalVisible(false)}
        onSubmit={handleShiftSubmit}
        onDelete={handleShiftDelete}
      />
    </View>
  );
}

type JobCardProps = {
  job: JobRow;
  todayIso: string;
  monthNet: number | undefined;
  onEdit: () => void;
  onToggleActive: () => void;
};

function JobCard({ job, todayIso, monthNet, onEdit, onToggleActive }: JobCardProps) {
  const payday = job.is_active ? getNextPayday(job, todayIso) : null;

  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-2">
          <Text className="font-inter-semibold text-base text-text-primary">{job.name}</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            {getJobTypeLabel(job.job_type)} · {formatPaySummary(job)}
          </Text>
        </View>
        {job.is_active ? (
          <Badge label="Active" tone="primary" />
        ) : (
          <Badge label="Archived" tone="neutral" />
        )}
      </View>

      {job.location || job.schedule_notes || job.schedule_date ? (
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          {[
            job.location,
            job.schedule_notes,
            job.schedule_date
              ? `Next scheduled ${formatShortDate(job.schedule_date, todayIso)}`
              : null,
          ]
            .filter((part) => Boolean(part))
            .join(" · ")}
        </Text>
      ) : null}

      <View className="mt-3 flex-row border-t border-border pt-3">
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-xs text-text-secondary">Next payday</Text>
          <Text className="mt-0.5 font-inter-semibold text-sm text-text-primary">
            {payday ? formatShortDate(payday, todayIso) : "Not set"}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="font-inter-medium text-xs text-text-secondary">This month net</Text>
          <Text className="mt-0.5 font-inter-semibold text-sm text-text-primary">
            {job.is_active && monthNet !== undefined ? formatCAD(monthNet) : "—"}
          </Text>
        </View>
      </View>

      <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
        {formatPercentValue(job.income_tax_pct)}% income tax ·{" "}
        {formatPercentValue(job.deductions_pct)}% deductions · {formatCAD(job.deductions_fixed)}{" "}
        fixed/mo
      </Text>

      <View className="mt-3 flex-row gap-2">
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${job.name}`}
          className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-3 py-2 active:opacity-80"
        >
          <Text className="font-inter-semibold text-sm text-text-primary">Edit</Text>
        </Pressable>
        <Pressable
          onPress={onToggleActive}
          accessibilityRole="button"
          accessibilityLabel={job.is_active ? `Archive ${job.name}` : `Restore ${job.name}`}
          className="flex-1 items-center justify-center rounded-xl border border-border bg-surface-secondary px-3 py-2 active:opacity-80"
        >
          <Text className="font-inter-semibold text-sm text-text-secondary">
            {job.is_active ? "Archive" : "Restore"}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}


