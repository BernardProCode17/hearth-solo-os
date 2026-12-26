/**
 * Keepwell OS — delete-account Edge Function (v1.13.0, Batch B).
 *
 * Secure in-app account deletion (Google Play + Apple App Store compliant):
 *   1. Authenticate the caller from the `Authorization: Bearer <jwt>` header
 *      via `auth.getUser()` — a `user_id` sent in the request body is NEVER
 *      trusted (the function ignores the body entirely).
 *   2. Sweep every Storage object under `<user.id>/` in every app bucket.
 *      The app uses two private buckets, both keyed by the first folder being
 *      the user id (RLS invariant from migrations 004/005):
 *        - `vault`   -> `<uid>/` (documents), `<uid>/maintenance/`,
 *                       `<uid>/notes/`, `<uid>/vehicles/`, `<uid>/support/`
 *        - `avatars` -> `<uid>/avatar-*.jpg`
 *      Listing is recursive, so any current or future sub-folder is covered.
 *   3. Delete the auth user with `admin.auth.admin.deleteUser(user.id)`.
 *      Every public table references `auth.users(id) on delete cascade`
 *      (support_ticket_messages cascades through its ticket; its sender_id is
 *      `on delete set null`), so all household rows cascade cleanly.
 *
 * Server-only secret: SUPABASE_SERVICE_ROLE_KEY (auto-injected by the hosted
 * Edge Runtime; never shipped to the Expo app). A new-style project that only
 * exposes SUPABASE_SECRET_KEYS is also supported.
 *
 * Ordering guarantee: if Storage cleanup fails we return 500 BEFORE deleting
 * the auth user, so files are never orphaned and the client can retry without
 * anything being wiped. The client only clears local state after `{ ok: true }`.
 *
 * Deploy: npx supabase functions deploy delete-account --use-api --yes
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** Private buckets whose objects all live under `<userId>/...`. */
const USER_BUCKETS = ["vault", "avatars"] as const;

/** Supabase Storage list page size (max 1000). */
const LIST_PAGE_SIZE = 1000;
/** Supabase Storage remove chunk size. */
const REMOVE_CHUNK_SIZE = 100;

interface StorageListEntry {
  name: string;
  id?: string | null;
  metadata?: unknown;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function errorResponse(error: string, message: string, status: number): Response {
  return jsonResponse({ ok: false, error, message }, status);
}

/** Service-role key (new projects may only expose the new secret-keys map). */
function resolveServiceRoleKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy && legacy.trim().length > 0) return legacy.trim();
  try {
    const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const value = parsed.default ?? Object.values(parsed)[0];
      if (typeof value === "string" && value.trim().length > 0) return value.trim();
    }
  } catch {
    // Malformed secret map — reported as server_misconfigured below.
  }
  return "";
}

/**
 * Collect every object path under `<userId>/` in one bucket (recursively
 * follows sub-folders). Folder entries come back from Storage with a null
 * `id` / missing `metadata`; file entries carry both and are returned as full
 * object paths (`<userId>/...`).
 */
async function listUserObjectPaths(
  admin: SupabaseClient,
  bucket: string,
  userId: string,
): Promise<{ paths: string[]; error: string | null }> {
  const paths: string[] = [];
  const queue: string[] = [userId];

  while (queue.length > 0) {
    const prefix = queue.shift() as string;
    let offset = 0;

    for (;;) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, {
        limit: LIST_PAGE_SIZE,
        offset,
      });
      if (error) {
        const message = String(error.message ?? "");
        // A bucket that was never provisioned has nothing to clean up.
        if (/not found/i.test(message)) break;
        return { paths, error: message || `Could not list files in ${bucket}.` };
      }

      const entries = ((data ?? []) as StorageListEntry[]).filter(
        (entry) => entry && typeof entry.name === "string" && entry.name.length > 0,
      );
      for (const entry of entries) {
        const fullPath = `${prefix}/${entry.name}`;
        const isFolder = entry.id === null || entry.id === undefined || entry.metadata == null;
        if (isFolder) {
          queue.push(fullPath);
        } else {
          paths.push(fullPath);
        }
      }

      if (entries.length < LIST_PAGE_SIZE) break;
      offset += entries.length;
    }
  }

  return { paths, error: null };
}

/** Remove every object under `<userId>/` in one bucket, in chunks. */
async function removeUserObjects(
  admin: SupabaseClient,
  bucket: string,
  userId: string,
): Promise<string | null> {
  const { paths, error } = await listUserObjectPaths(admin, bucket, userId);
  if (error) return error;

  for (let index = 0; index < paths.length; index += REMOVE_CHUNK_SIZE) {
    const chunk = paths.slice(index, index + REMOVE_CHUNK_SIZE);
    const { error: removeError } = await admin.storage.from(bucket).remove(chunk);
    if (removeError) {
      return String(removeError.message ?? "") || `Could not remove files from ${bucket}.`;
    }
  }

  return null;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    // 204 must not carry a body (Deno throws on a non-null body).
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", "Use POST to delete an account.", 405);
  }

  // 1) Authenticate the caller strictly from the Authorization header.
  const authHeader = req.headers.get("Authorization") ?? req.headers.get("authorization") ?? "";
  const token = /^bearer\s+/i.test(authHeader) ? authHeader.replace(/^bearer\s+/i, "").trim() : "";
  if (token.length === 0) {
    return errorResponse(
      "missing_authorization",
      "Sign in again, then try deleting your account.",
      401,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey =
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const serviceRoleKey = resolveServiceRoleKey();
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return errorResponse(
      "server_misconfigured",
      "Account deletion isn't available right now. Nothing was deleted - please try again later.",
      500,
    );
  }

  try {
    const caller = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userError } = await caller.auth.getUser(token);
    const user = userData?.user ?? null;
    if (userError || !user) {
      return errorResponse(
        "unauthorized",
        "Your session has expired. Sign in again, then try deleting your account.",
        401,
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 2) Remove every Storage object that belongs to this user.
    for (const bucket of USER_BUCKETS) {
      const storageError = await removeUserObjects(admin, bucket, user.id);
      if (storageError) {
        return errorResponse(
          "storage_cleanup_failed",
          "We couldn't remove your uploaded files, so nothing was deleted. Please try again.",
          500,
        );
      }
    }

    // 3) Delete the auth user — every public row cascades from auth.users.
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return errorResponse(
        "delete_user_failed",
        "We couldn't finish deleting your account. Nothing was deleted - please try again.",
        500,
      );
    }

    return jsonResponse({ ok: true });
  } catch {
    return errorResponse(
      "unknown",
      "Couldn't delete your account. Nothing was deleted - please try again.",
      500,
    );
  }
});
