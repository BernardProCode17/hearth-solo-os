import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import {
  createIncomeEntry as createIncomeEntryRequest,
  deleteIncomeEntry as deleteIncomeEntryRequest,
  fetchIncomeEntries,
  updateIncomeEntry as updateIncomeEntryRequest,
  type IncomeEntryCreateInput,
  type IncomeEntryUpdateInput,
} from "@/lib/incomeEntries";
import {
  createJob as createJobRequest,
  createWorkShift as createWorkShiftRequest,
  deleteWorkShift as deleteWorkShiftRequest,
  fetchJobs,
  fetchWorkShifts,
  setJobActive as setJobActiveRequest,
  updateJob as updateJobRequest,
  updateWorkShift as updateWorkShiftRequest,
  type JobCreateInput,
  type JobUpdateInput,
  type WorkShiftCreateInput,
  type WorkShiftUpdateInput,
} from "@/lib/work";
import { getWorkErrorMessage } from "@/lib/workRules";
import type { IncomeEntryRow, JobRow, WorkShiftRow } from "@/types/contracts";

export interface WorkContextValue {
  jobs: JobRow[];
  shifts: WorkShiftRow[];
  /** Other / jobless income entries (v1.9.0, `income_entries`). */
  incomeEntries: IncomeEntryRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createJob: (input: JobCreateInput) => Promise<JobRow>;
  updateJob: (jobId: string, patch: JobUpdateInput) => Promise<JobRow>;
  /** Archive (false) or restore (true) a job. */
  setJobActive: (jobId: string, isActive: boolean) => Promise<JobRow>;
  createShift: (input: WorkShiftCreateInput) => Promise<WorkShiftRow>;
  updateShift: (shiftId: string, patch: WorkShiftUpdateInput) => Promise<WorkShiftRow>;
  deleteShift: (shiftId: string) => Promise<void>;
  createIncomeEntry: (input: IncomeEntryCreateInput) => Promise<IncomeEntryRow>;
  updateIncomeEntry: (
    incomeEntryId: string,
    patch: IncomeEntryUpdateInput,
  ) => Promise<IncomeEntryRow>;
  deleteIncomeEntry: (incomeEntryId: string) => Promise<void>;
}

const WorkContext = createContext<WorkContextValue | undefined>(undefined);

/**
 * Shared Work & Income state for the Work screen (#14), Budget → ExIn
 * (this month's estimated income + last month's income), More, and Cloud Sync.
 * Loads `jobs` + `work_shifts` (migration `011_work_tracker.sql`) for the
 * signed-in user once onboarding is complete.
 */
export function WorkProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [shifts, setShifts] = useState<WorkShiftRow[]>([]);
  const [incomeEntries, setIncomeEntries] = useState<IncomeEntryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setJobs([]);
      setShifts([]);
      setIncomeEntries([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchJobs(user.id), fetchWorkShifts(user.id), fetchIncomeEntries(user.id)])
      .then(([jobRows, shiftRows, incomeRows]) => {
        if (!active) return;
        setJobs(jobRows);
        setShifts(shiftRows);
        setIncomeEntries(incomeRows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getWorkErrorMessage(loadError));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!user || onboardingStatus !== "complete") return false;
    setRefreshing(true);
    setError(null);
    try {
      const [jobRows, shiftRows, incomeRows] = await Promise.all([
        fetchJobs(user.id),
        fetchWorkShifts(user.id),
        fetchIncomeEntries(user.id),
      ]);
      setJobs(jobRows);
      setShifts(shiftRows);
      setIncomeEntries(incomeRows);
      return true;
    } catch (loadError) {
      setError(getWorkErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createJob = useCallback(
    async (input: JobCreateInput): Promise<JobRow> => {
      if (!user) throw new Error("Sign in to manage jobs.");
      setActionError(null);
      try {
        const created = await createJobRequest(user.id, input);
        setJobs((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateJob = useCallback(
    async (jobId: string, patch: JobUpdateInput): Promise<JobRow> => {
      if (!user) throw new Error("Sign in to manage jobs.");
      setActionError(null);
      try {
        const updated = await updateJobRequest(user.id, jobId, patch);
        setJobs((current) => current.map((job) => (job.id === updated.id ? updated : job)));
        return updated;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const setJobActive = useCallback(
    async (jobId: string, isActive: boolean): Promise<JobRow> => {
      if (!user) throw new Error("Sign in to manage jobs.");
      setActionError(null);
      try {
        const updated = await setJobActiveRequest(user.id, jobId, isActive);
        setJobs((current) => current.map((job) => (job.id === updated.id ? updated : job)));
        return updated;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createShift = useCallback(
    async (input: WorkShiftCreateInput): Promise<WorkShiftRow> => {
      if (!user) throw new Error("Sign in to log shifts.");
      setActionError(null);
      try {
        const created = await createWorkShiftRequest(user.id, input);
        setShifts((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateShift = useCallback(
    async (shiftId: string, patch: WorkShiftUpdateInput): Promise<WorkShiftRow> => {
      if (!user) throw new Error("Sign in to log shifts.");
      setActionError(null);
      try {
        const updated = await updateWorkShiftRequest(user.id, shiftId, patch);
        setShifts((current) =>
          current.map((shift) => (shift.id === updated.id ? updated : shift)),
        );
        return updated;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteShift = useCallback(
    async (shiftId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to log shifts.");
      setActionError(null);
      try {
        await deleteWorkShiftRequest(user.id, shiftId);
        setShifts((current) => current.filter((shift) => shift.id !== shiftId));
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createIncomeEntry = useCallback(
    async (input: IncomeEntryCreateInput): Promise<IncomeEntryRow> => {
      if (!user) throw new Error("Sign in to add income.");
      setActionError(null);
      try {
        const created = await createIncomeEntryRequest(user.id, input);
        setIncomeEntries((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateIncomeEntry = useCallback(
    async (incomeEntryId: string, patch: IncomeEntryUpdateInput): Promise<IncomeEntryRow> => {
      if (!user) throw new Error("Sign in to add income.");
      setActionError(null);
      try {
        const updated = await updateIncomeEntryRequest(user.id, incomeEntryId, patch);
        setIncomeEntries((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
        return updated;
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteIncomeEntry = useCallback(
    async (incomeEntryId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to add income.");
      setActionError(null);
      try {
        await deleteIncomeEntryRequest(user.id, incomeEntryId);
        setIncomeEntries((current) => current.filter((entry) => entry.id !== incomeEntryId));
      } catch (mutationError) {
        const message = getWorkErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<WorkContextValue>(
    () => ({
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
    }),
    [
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
    ],
  );

  return <WorkContext.Provider value={value}>{children}</WorkContext.Provider>;
}

export function useWork(): WorkContextValue {
  const context = useContext(WorkContext);
  if (!context) {
    throw new Error("useWork must be used within a WorkProvider");
  }
  return context;
}
