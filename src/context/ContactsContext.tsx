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
import { getContactErrorMessage } from "@/lib/contactRules";
import {
  createContact as createContactRequest,
  deleteContact as deleteContactRequest,
  fetchContacts,
  updateContact as updateContactRequest,
  type ContactCreateInput,
  type ContactUpdateInput,
} from "@/lib/contacts";
import type { ContactRow } from "@/types/contracts";

export interface ContactsContextValue {
  contacts: ContactRow[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refresh: () => Promise<boolean>;
  createContact: (input: ContactCreateInput) => Promise<ContactRow>;
  updateContact: (contactId: string, patch: ContactUpdateInput) => Promise<ContactRow>;
  deleteContact: (contactId: string) => Promise<void>;
}

const ContactsContext = createContext<ContactsContextValue | undefined>(undefined);

/**
 * Shared contact book state for Contacts (#19) and the More hub badge. Loads
 * `contacts` (migration `015_ids_and_contacts.sql`) for the signed-in user
 * once onboarding is complete.
 */
export function ContactsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status: onboardingStatus } = useOnboarding();

  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ready = onboardingStatus === "complete" && user !== null;

  useEffect(() => {
    let active = true;

    if (!ready || !user) {
      setContacts([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    fetchContacts(user.id)
      .then((rows) => {
        if (!active) return;
        setContacts(rows);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(getContactErrorMessage(loadError));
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
      setContacts(await fetchContacts(user.id));
      return true;
    } catch (loadError) {
      setError(getContactErrorMessage(loadError));
      return false;
    } finally {
      setRefreshing(false);
    }
  }, [user?.id, onboardingStatus]);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const createContact = useCallback(
    async (input: ContactCreateInput): Promise<ContactRow> => {
      if (!user) throw new Error("Sign in to manage contacts.");
      setActionError(null);
      try {
        const created = await createContactRequest(user.id, input);
        setContacts((current) => [...current, created]);
        return created;
      } catch (mutationError) {
        const message = getContactErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const updateContact = useCallback(
    async (contactId: string, patch: ContactUpdateInput): Promise<ContactRow> => {
      if (!user) throw new Error("Sign in to manage contacts.");
      setActionError(null);
      try {
        const updated = await updateContactRequest(user.id, contactId, patch);
        setContacts((current) =>
          current.map((contact) => (contact.id === updated.id ? updated : contact)),
        );
        return updated;
      } catch (mutationError) {
        const message = getContactErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const deleteContact = useCallback(
    async (contactId: string): Promise<void> => {
      if (!user) throw new Error("Sign in to manage contacts.");
      setActionError(null);
      try {
        await deleteContactRequest(user.id, contactId);
        setContacts((current) => current.filter((contact) => contact.id !== contactId));
      } catch (mutationError) {
        const message = getContactErrorMessage(mutationError);
        setActionError(message);
        throw new Error(message);
      }
    },
    [user],
  );

  const value = useMemo<ContactsContextValue>(
    () => ({
      contacts,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createContact,
      updateContact,
      deleteContact,
    }),
    [
      contacts,
      loading,
      refreshing,
      error,
      actionError,
      clearActionError,
      refresh,
      createContact,
      updateContact,
      deleteContact,
    ],
  );

  return <ContactsContext.Provider value={value}>{children}</ContactsContext.Provider>;
}

export function useContacts(): ContactsContextValue {
  const context = useContext(ContactsContext);
  if (!context) {
    throw new Error("useContacts must be used within a ContactsProvider");
  }
  return context;
}
