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
  createConditionLog as createConditionLogRequest,
  createLeaseProfile as createLeaseProfileRequest,
  createMaintenanceRequest as createMaintenanceRequestRequest,
  deleteConditionLog as deleteConditionLogRequest,
  deleteLeaseProfile as deleteLeaseProfileRequest,
  deleteMaintenanceRequest as deleteMaintenanceRequestRequest,
  fetchConditionLogs,
  fetchLeaseProfiles,
  fetchMaintenanceRequests,
  updateConditionLog as updateConditionLogRequest,
  updateLeaseProfile as updateLeaseProfileRequest,
  updateMaintenanceRequest as updateMaintenanceRequestRequest,
  type ConditionLogCreateInput,
  type ConditionLogUpdateInput,
  type LeaseProfileCreateInput,
  type LeaseProfileUpdateInput,
  type MaintenanceRequestCreateInput,
  type MaintenanceRequestUpdateInput,
} from "@/lib/renterCare";
import { getRenterCareErrorMessage } from "@/lib/renterCareRules";
import { removeVaultFile } from "@/lib/vaultStorage";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import type {
  ConditionLogRow,
  LeaseProfileRow,
  MaintenanceRequestRow,
} from "@/types/contracts";

export interface RenterCareContextValue {
  requests: MaintenanceRequestRow[];
  leases: LeaseProfileRow[];
  conditionLogs: ConditionLogRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createRequest: (input: MaintenanceRequestCreateInput) => Promise<MaintenanceRequestRow>;
  updateRequest: (
    requestId: string,
    patch: MaintenanceRequestUpdateInput,
  ) => Promise<MaintenanceRequestRow>;
  deleteRequest: (requestId: string) => Promise<void>;
  createLease: (input: LeaseProfileCreateInput) => Promise<LeaseProfileRow>;
  updateLease: (leaseId: string, patch: LeaseProfileUpdateInput) => Promise<LeaseProfileRow>;
  deleteLease: (leaseId: string) => Promise<void>;
  createConditionLog: (input: ConditionLogCreateInput) => Promise<ConditionLogRow>;
  updateConditionLog: (
    logId: string,
    patch: ConditionLogUpdateInput,
  ) => Promise<ConditionLogRow>;
  /** Deletes the entry and best-effort removes its private Vault photo. */
  deleteConditionLog: (logId: string) => Promise<void>;
}

const RenterCareContext = createContext<RenterCareContextValue | undefined>(undefined);

/**
 * Shared Renter Care state for Maintenance (#15), Lease & Condition Log (#16),
 * the More hub badges, and Cloud Sync. Loads `maintenance_requests`,
 * `lease_profiles`, and `condition_logs` (migration `013_renter_care.sql`)
 * for the signed-in user once onboarding is complete.
 */
export function RenterCareProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [requests, setRequests] = useState<MaintenanceRequestRow[]>([]);
  const [leases, setLeases] = useState<LeaseProfileRow[]>([]);
  const [conditionLogs, setConditionLogs] = useState<ConditionLogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setRequests([]);
      setLeases([]);
      setConditionLogs([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([
      fetchMaintenanceRequests(user.id),
      fetchLeaseProfiles(user.id),
      fetchConditionLogs(user.id),
    ])
      .then(([requestRows, leaseRows, logRows]) => {
        if (!active) return;
        setRequests(requestRows);
        setLeases(leaseRows);
        setConditionLogs(logRows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getRenterCareErrorMessage(loadError));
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
      const [requestRows, leaseRows, logRows] = await Promise.all([
        fetchMaintenanceRequests(user.id),
        fetchLeaseProfiles(user.id),
        fetchConditionLogs(user.id),
      ]);
      setRequests(requestRows);
      setLeases(leaseRows);
      setConditionLogs(logRows);
      return true;
    } catch (loadError) {
      setError(getRenterCareErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createRequest = useCallback(
    async (input: MaintenanceRequestCreateInput): Promise<MaintenanceRequestRow> => {
      if (!user) throw new Error("Sign in to manage maintenance requests.");
      setActionError(null);
      try {
        const created = await createMaintenanceRequestRequest(user.id, input);
        setRequests((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateRequest = useCallback(
    async (
      requestId: string,
      patch: MaintenanceRequestUpdateInput,
    ): Promise<MaintenanceRequestRow> => {
      if (!user) throw new Error("Sign in to manage maintenance requests.");
      setActionError(null);
      try {
        const updated = await updateMaintenanceRequestRequest(user.id, requestId, patch);
        setRequests((current) =>
          current.map((row) => (row.id === updated.id ? updated : row)),
        );
        return updated;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteRequest = useCallback(
    async (requestId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage maintenance requests.");
      setActionError(null);
      try {
        const deleted = await deleteMaintenanceRequestRequest(user.id, requestId);
        // Row-first cleanup: remove the request's private vault photos best-effort.
        for (const path of deleted.photo_paths) {
          invalidateSignedUrl(path);
          void removeVaultFile(path).catch(() => undefined);
        }
        setRequests((current) => current.filter((row) => row.id !== requestId));
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createLease = useCallback(
    async (input: LeaseProfileCreateInput): Promise<LeaseProfileRow> => {
      if (!user) throw new Error("Sign in to manage your lease.");
      setActionError(null);
      try {
        const created = await createLeaseProfileRequest(user.id, input);
        setLeases((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateLease = useCallback(
    async (leaseId: string, patch: LeaseProfileUpdateInput): Promise<LeaseProfileRow> => {
      if (!user) throw new Error("Sign in to manage your lease.");
      setActionError(null);
      try {
        const updated = await updateLeaseProfileRequest(user.id, leaseId, patch);
        setLeases((current) => current.map((row) => (row.id === updated.id ? updated : row)));
        return updated;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteLease = useCallback(
    async (leaseId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage your lease.");
      setActionError(null);
      try {
        await deleteLeaseProfileRequest(user.id, leaseId);
        setLeases((current) => current.filter((row) => row.id !== leaseId));
        // Condition logs keep their history; the FK is ON DELETE SET NULL.
        setConditionLogs((current) =>
          current.map((row) => (row.lease_id === leaseId ? { ...row, lease_id: null } : row)),
        );
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const createConditionLog = useCallback(
    async (input: ConditionLogCreateInput): Promise<ConditionLogRow> => {
      if (!user) throw new Error("Sign in to update your condition log.");
      setActionError(null);
      try {
        const created = await createConditionLogRequest(user.id, input);
        setConditionLogs((current) => [created, ...current]);
        return created;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateConditionLog = useCallback(
    async (logId: string, patch: ConditionLogUpdateInput): Promise<ConditionLogRow> => {
      if (!user) throw new Error("Sign in to update your condition log.");
      setActionError(null);
      const previous = conditionLogs.find((row) => row.id === logId) ?? null;
      try {
        const updated = await updateConditionLogRequest(user.id, logId, patch);
        setConditionLogs((current) => current.map((row) => (row.id === updated.id ? updated : row)));
        // Replacing or removing the photo: best-effort cleanup of the old Vault object.
        if (
          previous?.photo_path &&
          patch.photo_path !== undefined &&
          patch.photo_path !== previous.photo_path
        ) {
          void removeVaultFile(previous.photo_path).catch(() => undefined);
        }
        return updated;
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, conditionLogs],
  );

  const deleteConditionLog = useCallback(
    async (logId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to update your condition log.");
      setActionError(null);
      try {
        const deleted = await deleteConditionLogRequest(user.id, logId);
        setConditionLogs((current) => current.filter((row) => row.id !== logId));
        if (deleted.photo_path) {
          void removeVaultFile(deleted.photo_path).catch(() => undefined);
        }
      } catch (mutationError) {
        const message = getRenterCareErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<RenterCareContextValue>(
    () => ({
      requests,
      leases,
      conditionLogs,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createRequest,
      updateRequest,
      deleteRequest,
      createLease,
      updateLease,
      deleteLease,
      createConditionLog,
      updateConditionLog,
      deleteConditionLog,
    }),
    [
      requests,
      leases,
      conditionLogs,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createRequest,
      updateRequest,
      deleteRequest,
      createLease,
      updateLease,
      deleteLease,
      createConditionLog,
      updateConditionLog,
      deleteConditionLog,
    ],
  );

  return <RenterCareContext.Provider value={value}>{children}</RenterCareContext.Provider>;
}

export function useRenterCare(): RenterCareContextValue {
  const context = useContext(RenterCareContext);
  if (!context) {
    throw new Error("useRenterCare must be used within a RenterCareProvider");
  }
  return context;
}
