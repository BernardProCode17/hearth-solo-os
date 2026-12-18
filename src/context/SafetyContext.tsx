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
  fetchEmergencyCard,
  fetchSafetyProfile,
  getSafetyErrorMessage,
  saveSafetyCard,
  type SafetyCardSaveInput,
  type SafetySaveResult,
} from "@/lib/safety";
import { updateProfile, type ProfileUpdateInput } from "@/lib/profile";
import {
  applyProfileDefaultContact,
  emptySafetyCard,
  type SafetyCardLike,
} from "@/lib/safetyRules";
import type { IsoTimestamp, ProfileRow } from "@/types/contracts";

export type SafetyCardModel = SafetyCardLike & { updated_at?: IsoTimestamp };

export interface SafetyContextValue {
  card: SafetyCardModel;
  profile: ProfileRow | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  saveCard: (input: SafetyCardSaveInput) => Promise<SafetySaveResult>;
  /** Save the shared `profiles` row and refresh the ICE default-contact prefill. */
  saveProfile: (patch: ProfileUpdateInput) => Promise<ProfileRow>;
}

const SafetyContext = createContext<SafetyContextValue | undefined>(undefined);

/**
 * Shared Safety & ICE Card state (#6): loads `emergency_card` + `profiles`,
 * prefills the primary contact from the profile default when the card has no
 * contacts, and syncs the primary contact back to the profile on save.
 */
export function SafetyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [card, setCard] = useState<SafetyCardModel>(() => emptySafetyCard());
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setCard(emptySafetyCard());
      setProfile(null);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    Promise.all([fetchEmergencyCard(user.id), fetchSafetyProfile(user.id)])
      .then(([cardRow, profileRow]) => {
        if (!active) return;
        const baseCard: SafetyCardLike = cardRow ?? emptySafetyCard();
        setCard(applyProfileDefaultContact(baseCard, profileRow));
        setProfile(profileRow);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getSafetyErrorMessage(loadError));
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
      const [cardRow, profileRow] = await Promise.all([
        fetchEmergencyCard(user.id),
        fetchSafetyProfile(user.id),
      ]);
      const baseCard: SafetyCardLike = cardRow ?? emptySafetyCard();
      setCard(applyProfileDefaultContact(baseCard, profileRow));
      setProfile(profileRow);
      return true;
    } catch (loadError) {
      setError(getSafetyErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const saveCard = useCallback(
    async (input: SafetyCardSaveInput): Promise<SafetySaveResult> => {
      if (!user) {
        const message = "Sign in to save your Safety & ICE Card.";
        setActionError(message);
        throw new Error(message);
      }
      setActionError(null);
      try {
        const result = await saveSafetyCard(user.id, input);
        setCard(result.card);
        setProfile(result.profile);
        return result;
      } catch (mutationError) {
        const message = getSafetyErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const saveProfile = useCallback(
    async (patch: ProfileUpdateInput): Promise<ProfileRow> => {
      if (!user) {
        const message = "Sign in to save your profile.";
        setActionError(message);
        throw new Error(message);
      }
      setActionError(null);
      try {
        const updated = await updateProfile(user.id, patch);
        setProfile(updated);
        setCard((current) => ({
          ...applyProfileDefaultContact(current, updated),
          updated_at: current.updated_at,
        }));
        return updated;
      } catch (mutationError) {
        const message = getSafetyErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<SafetyContextValue>(
    () => ({
      card,
      profile,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      saveCard,
      saveProfile,
    }),
    [
      card,
      profile,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      saveCard,
      saveProfile,
    ],
  );

  return <SafetyContext.Provider value={value}>{children}</SafetyContext.Provider>;
}

export function useSafety(): SafetyContextValue {
  const context = useContext(SafetyContext);
  if (!context) {
    throw new Error("useSafety must be used within a SafetyProvider");
  }
  return context;
}
