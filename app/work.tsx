import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { EmptyState, GroupedCard, InlineError, ScreenHeader } from "@/components/ui";
import { IncomeEntryFormModal } from "@/components/work/IncomeEntryFormModal";
import { JobDetailSheet } from "@/components/work/JobDetailSheet";
import { JobFormModal } from "@/components/work/JobFormModal";
import { JobRow } from "@/components/work/JobRow";
import { LogShiftModal } from "@/components/work/LogShiftModal";
import { OtherIncomeSection } from "@/components/work/OtherIncomeSection";
import { ShiftPayCycleSection } from "@/components/work/ShiftPayCycleSection";
import { WorkSummaryCards } from "@/components/work/WorkSummaryCards";
import { useSafety } from "@/context/SafetyContext";
import { useWork } from "@/context/WorkContext";
import type { IncomePayload } from "@/lib/incomeRules";
import { goBackOr } from "@/lib/navigation";
import { getLocalTodayIso } from "@/lib/taskRules";
import {
  buildWorkSummary,
  sortJobsForWork,
  type JobPayload,
  type ShiftPayload,
} from "@/lib/workRules";
import { keepwellTokens } from "@/theme/tokens";
import type { IncomeEntryRow, JobRow as JobRowData, WorkShiftRow } from "@/types/contracts";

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
    incomeEntries,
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
    createIncomeEntry,
    updateIncomeEntry,
    deleteIncomeEntry,
  } = useWork();

  const [jobModalVisible, setJobModalVisible] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRowData | null>(null);
  const [detailJob, setDetailJob] = useState<JobRowData | null>(null);
  const [shiftModalVisible, setShiftModalVisible] = useState(false);
  const [editingShift, setEditingShift] = useState<WorkShiftRow | null>(null);
  const [incomeModalVisible, setIncomeModalVisible] = useState(false);
  const [editingIncome, setEditingIncome] = useState<IncomeEntryRow | null>(null);
  const autoLogHandled = useRef(false);

  const todayIso = getLocalTodayIso();
  const regionCode = profile?.region_code ?? null;

  const summary = useMemo(
    () => buildWorkSummary({ jobs, shifts, todayIso }),
    [jobs, shifts, todayIso],
  );
  const activeJobs = useMemo(() => sortJobsForWork(jobs.filter((job) => job.is_active)), [jobs]);
  const archivedJobs = useMemo(() => sortJobsForWork(jobs.filter((job) => !job.is_active)), [jobs]);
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

  const openEditJob = useCallback((job: JobRowData) => {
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

  const openAddIncome = useCallback(() => {
    setEditingIncome(null);
    setIncomeModalVisible(true);
  }, []);

  const openEditIncome = useCallback((entry: IncomeEntryRow) => {
    setEditingIncome(entry);
    setIncomeModalVisible(true);
  }, []);

  // ExIn shortcut ("Log shift") and onboarding ("I have a primary job") pass
  // ?log=1 → open the Log Shift / Job form exactly once, then clear the param so
  // re-renders, refreshes, or navigating back never re-trigger the modal.
  useEffect(() => {
    if (logParam !== "1" || autoLogHandled.current) return;
    if (loading) return;
    autoLogHandled.current = true;
    router.setParams({ log: "" });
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

  const handleIncomeSubmit = async (payload: IncomePayload, entryId: string | null) => {
    if (entryId) {
      await updateIncomeEntry(entryId, payload);
    } else {
      await createIncomeEntry(payload);
    }
  };

  const handleIncomeDelete = async (entry: IncomeEntryRow) => {
    await deleteIncomeEntry(entry.id);
  };

  const handleToggleActive = (job: JobRowData) => {
    void setJobActive(job.id, !job.is_active).catch(() => undefined);
  };

  return (
    <View className="flex-1 bg-canvas">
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
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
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

        {loading && jobs.length === 0 && incomeEntries.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          </View>
        ) : jobs.length === 0 ? (
          <>
            <EmptyState
              icon="briefcase-outline"
              title="No jobs yet"
              description="Add your full-time, part-time, or gig jobs to track shifts and paydays. No job but still receive income? Add it under Other income below."
              actionLabel="Add job"
              onAction={openAddJob}
              className="py-10"
            />
            <OtherIncomeSection
              incomeEntries={incomeEntries}
              todayIso={todayIso}
              onAdd={openAddIncome}
              onEdit={openEditIncome}
            />
          </>
        ) : (
          <>
            {activeJobs.length > 0 ? (
              <WorkSummaryCards summary={summary} todayIso={todayIso} />
            ) : null}

            <View className="mt-6 flex-row items-center justify-between">
              <Text className="font-inter-semibold text-sm text-text-secondary">Jobs</Text>
              <Pressable
                onPress={openAddJob}
                accessibilityRole="button"
                accessibilityLabel="Add job"
                hitSlop={6}
                className="flex-row items-center py-1 active:opacity-70"
              >
                <Ionicons name="add" size={15} color={keepwellTokens.colors.primary} />
                <Text className="ml-1 font-inter-semibold text-sm text-primary">Add job</Text>
              </Pressable>
            </View>

            <GroupedCard className="mt-2">
              {activeJobs.map((job, index) => (
                <JobRow
                  key={job.id}
                  job={job}
                  monthNet={breakdownByJob.get(job.id)?.net}
                  divider={index > 0}
                  onDetail={() => setDetailJob(job)}
                  onEdit={() => openEditJob(job)}
                  onToggleActive={() => handleToggleActive(job)}
                />
              ))}
            </GroupedCard>

            {archivedJobs.length > 0 ? (
              <>
                <Text className="mb-2 mt-6 font-inter-semibold text-sm text-text-secondary">
                  Archived jobs
                </Text>
                <GroupedCard>
                  {archivedJobs.map((job, index) => (
                    <JobRow
                      key={job.id}
                      job={job}
                      monthNet={undefined}
                      divider={index > 0}
                      onDetail={() => setDetailJob(job)}
                      onEdit={() => openEditJob(job)}
                      onToggleActive={() => handleToggleActive(job)}
                    />
                  ))}
                </GroupedCard>
              </>
            ) : null}

            <ShiftPayCycleSection
              jobs={activeJobs}
              shifts={shifts}
              todayIso={todayIso}
              onEditShift={openEditShift}
              onLogShift={openLogShift}
            />

            <OtherIncomeSection
              incomeEntries={incomeEntries}
              todayIso={todayIso}
              onAdd={openAddIncome}
              onEdit={openEditIncome}
            />
          </>
        )}
      </ScrollView>

      <JobDetailSheet
        job={detailJob}
        todayIso={todayIso}
        monthNet={detailJob ? breakdownByJob.get(detailJob.id)?.net : undefined}
        onClose={() => setDetailJob(null)}
        onEdit={() => {
          const job = detailJob;
          setDetailJob(null);
          if (job) openEditJob(job);
        }}
        onToggleActive={() => {
          const job = detailJob;
          setDetailJob(null);
          if (job) handleToggleActive(job);
        }}
      />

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

      <IncomeEntryFormModal
        visible={incomeModalVisible}
        entry={editingIncome}
        todayIso={todayIso}
        onClose={() => {
          setIncomeModalVisible(false);
          setEditingIncome(null);
        }}
        onSubmit={handleIncomeSubmit}
        onDelete={handleIncomeDelete}
      />
    </View>
  );
}
