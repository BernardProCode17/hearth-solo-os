import AsyncStorage from "@react-native-async-storage/async-storage";
import { FunctionsHttpError } from "@supabase/supabase-js";

import {
  DELETE_ACCOUNT_EDGE_FUNCTION,
  getDeleteAccountErrorMessage,
  isKeepwellLocalKey,
} from "@/lib/accountDeletionRules";
import { supabase } from "@/lib/supabase";

/**
 * Account deletion runtime (v1.13.0, Batch B).
 *
 * `requestAccountDeletion` invokes the server-side `delete-account` Edge
 * Function as the signed-in user (the function authenticates the JWT itself —
 * no user id is ever sent in the body). `clearKeepwellLocalKeys` wipes the
 * device's `keepwell:*` + legacy `hearth:*` AsyncStorage keys and is only
 * called after the server confirms `{ ok: true }`, so a failed deletion never
 * wipes local state prematurely. The Supabase session key (`sb-…-auth-token`)
 * is not touched here — AuthContext signs out right after (local scope).
 */

export type AccountDeletionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

interface FunctionErrorBody {
  ok?: unknown;
  error?: unknown;
  message?: unknown;
}

/** Read the JSON error body from a failed `functions.invoke` response. */
async function readFunctionErrorBody(context: unknown): Promise<FunctionErrorBody> {
  try {
    const response = context as { json?: () => Promise<unknown> } | null;
    if (response && typeof response.json === "function") {
      const body = await response.json();
      if (body && typeof body === "object") return body as FunctionErrorBody;
    }
  } catch {
    // Not JSON (gateway / proxy error) — fall through to the generic message.
  }
  return {};
}

function isNetworkFailure(message: string): boolean {
  return /fetch|network|load failed|failed to send|timed? ?out/i.test(message);
}

/**
 * Ask the delete-account Edge Function to permanently delete the signed-in
 * account. Never throws: every failure comes back as `{ ok: false, code,
 * message }` with an honest message stating that nothing was deleted.
 */
export async function requestAccountDeletion(): Promise<AccountDeletionResult> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return {
      ok: false,
      code: "unauthenticated",
      message: getDeleteAccountErrorMessage("unauthenticated"),
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke(DELETE_ACCOUNT_EDGE_FUNCTION, {
      method: "POST",
    });

    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = await readFunctionErrorBody(error.context);
        const code = typeof body.error === "string" ? body.error : "unknown";
        const detail = typeof body.message === "string" ? body.message : undefined;
        return { ok: false, code, message: getDeleteAccountErrorMessage(code, detail) };
      }
      const message = error.message ?? "";
      const code = isNetworkFailure(message) ? "network_error" : "unknown";
      return { ok: false, code, message: getDeleteAccountErrorMessage(code, message) };
    }

    const payload = data as { ok?: unknown } | null;
    if (!payload || payload.ok !== true) {
      return { ok: false, code: "unknown", message: getDeleteAccountErrorMessage("unknown") };
    }
    return { ok: true };
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : "";
    const code = isNetworkFailure(message) ? "network_error" : "unknown";
    return { ok: false, code, message: getDeleteAccountErrorMessage(code, message) };
  }
}

/**
 * Remove every Keepwell OS AsyncStorage key (`keepwell:*` + legacy `hearth:*`).
 * Device preferences only — the Supabase auth session is cleared by sign-out.
 */
export async function clearKeepwellLocalKeys(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const owned = keys.filter(isKeepwellLocalKey);
  if (owned.length > 0) {
    await AsyncStorage.multiRemove(owned);
  }
}
