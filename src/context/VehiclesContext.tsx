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
import { getVehicleErrorMessage } from "@/lib/vehicleRules";
import {
  createVehicle as createVehicleRequest,
  deleteVehicle as deleteVehicleRequest,
  fetchVehicles,
  updateVehicle as updateVehicleRequest,
  type VehicleCreateInput,
  type VehicleUpdateInput,
} from "@/lib/vehicles";
import { removeVaultFile, uploadVaultFile, type VaultFileInput } from "@/lib/vaultStorage";
import type { VehicleRow } from "@/types/contracts";

export interface VehiclesContextValue {
  vehicles: VehicleRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createVehicle: (input: VehicleCreateInput) => Promise<VehicleRow>;
  updateVehicle: (vehicleId: string, patch: VehicleUpdateInput) => Promise<VehicleRow>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
  /** Upload / replace / remove the private Vault photo for a vehicle. */
  setVehiclePhoto: (
    vehicleId: string,
    change: { file: VaultFileInput | null; remove: boolean },
  ) => Promise<VehicleRow>;
}

const VehiclesContext = createContext<VehiclesContextValue | undefined>(undefined);

/** Shared vehicles state for the Vehicles screen (#17) + More hub badge. */
export function VehiclesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setVehicles([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchVehicles(user.id)
      .then((rows) => {
        if (!active) return;
        setVehicles(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getVehicleErrorMessage(loadError));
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
      setVehicles(await fetchVehicles(user.id));
      return true;
    } catch (loadError) {
      setError(getVehicleErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createVehicle = useCallback(
    async (input: VehicleCreateInput): Promise<VehicleRow> => {
      if (!user) throw new Error("Sign in to manage vehicles.");
      setActionError(null);
      try {
        const created = await createVehicleRequest(user.id, input);
        setVehicles((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getVehicleErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateVehicle = useCallback(
    async (vehicleId: string, patch: VehicleUpdateInput): Promise<VehicleRow> => {
      if (!user) throw new Error("Sign in to manage vehicles.");
      setActionError(null);
      try {
        const updated = await updateVehicleRequest(user.id, vehicleId, patch);
        setVehicles((current) =>
          current.map((vehicle) => (vehicle.id === updated.id ? updated : vehicle)),
        );
        return updated;
      } catch (mutationError) {
        const message = getVehicleErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteVehicle = useCallback(
    async (vehicleId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage vehicles.");
      setActionError(null);
      try {
        await deleteVehicleRequest(user.id, vehicleId);
        setVehicles((current) => current.filter((vehicle) => vehicle.id !== vehicleId));
      } catch (mutationError) {
        const message = getVehicleErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const setVehiclePhoto = useCallback(
    async (
      vehicleId: string,
      change: { file: VaultFileInput | null; remove: boolean },
    ): Promise<VehicleRow> => {
      if (!user) throw new Error("Sign in to manage vehicles.");
      setActionError(null);
      const previous = vehicles.find((vehicle) => vehicle.id === vehicleId)?.photo_path ?? null;
      try {
        let nextPath: string | null = previous;
        if (change.file) {
          const uploaded = await uploadVaultFile(user.id, change.file, { folder: "vehicles" });
          nextPath = uploaded.storage_path;
        } else if (change.remove) {
          nextPath = null;
        }
        if (nextPath === previous) {
          const existing = vehicles.find((vehicle) => vehicle.id === vehicleId);
          if (existing) return existing;
        }
        const updated = await updateVehicleRequest(user.id, vehicleId, { photo_path: nextPath });
        setVehicles((current) =>
          current.map((vehicle) => (vehicle.id === updated.id ? updated : vehicle)),
        );
        if (previous && previous !== nextPath) {
          void removeVaultFile(previous).catch(() => undefined);
        }
        return updated;
      } catch (mutationError) {
        const message = getVehicleErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user, vehicles],
  );

  const value = useMemo<VehiclesContextValue>(
    () => ({
      vehicles,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createVehicle,
      updateVehicle,
      deleteVehicle,
      setVehiclePhoto,
    }),
    [
      vehicles,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createVehicle,
      updateVehicle,
      deleteVehicle,
      setVehiclePhoto,
    ],
  );

  return <VehiclesContext.Provider value={value}>{children}</VehiclesContext.Provider>;
}

export function useVehicles(): VehiclesContextValue {
  const context = useContext(VehiclesContext);
  if (!context) {
    throw new Error("useVehicles must be used within a VehiclesProvider");
  }
  return context;
}
