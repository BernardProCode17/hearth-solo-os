#!/usr/bin/env node
/**
 * Keepwell OS — Batch C live 2-account RLS + Storage isolation check.
 * See QA_BATCH_C.md ("Automated 2-account RLS & Storage isolation").
 *
 * Proves, against a real Supabase project, that two signed-in users can never
 * read, write, overwrite, delete or sign another user's rows or Storage
 * objects, and that profiles.is_admin / profiles.access_tags stay server-managed.
 *
 * Existing data is never touched: every row/object this script creates is
 * prefixed `qa-rls-check-<timestamp>` and removed in a finally block.
 *
 * Required environment variables (first two may also come from a local .env):
 *   EXPO_PUBLIC_SUPABASE_URL        project URL      (QA_SUPABASE_URL overrides)
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY   publishable key  (QA_SUPABASE_ANON_KEY)
 *   QA_USER_A_EMAIL / QA_USER_A_PASSWORD   disposable test account A
 *   QA_USER_B_EMAIL / QA_USER_B_PASSWORD   disposable test account B
 *
 * NEVER pass a service_role / secret key — the script refuses to run with one.
 *
 * Usage: node scripts/qa-rls-check.mjs
 * Exit:  0 = every check PASS, or PENDING_ENV when the QA_* variables are unset
 *        1 = at least one cross-account read/write leaked
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** 1x1 transparent PNG — allowed by both buckets (image/png). */
const PROBE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function readDotEnv() {
  const path = join(ROOT, ".env");
  const out = {};
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    out[match[1]] = match[2].replace(/^["']|["']$/g, "").trim();
  }
  return out;
}

const dotEnv = readDotEnv();
const env = (name) => (process.env[name] ?? dotEnv[name] ?? "").trim();

function jwtRole(key) {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

// ---------- configuration ----------
const url = env("QA_SUPABASE_URL") || env("EXPO_PUBLIC_SUPABASE_URL");
const anonKey = env("QA_SUPABASE_ANON_KEY") || env("EXPO_PUBLIC_SUPABASE_ANON_KEY");
const users = [
  { label: "A", email: env("QA_USER_A_EMAIL"), password: env("QA_USER_A_PASSWORD") },
  { label: "B", email: env("QA_USER_B_EMAIL"), password: env("QA_USER_B_PASSWORD") },
];

const missing = [];
if (!url) missing.push("QA_SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL)");
if (!anonKey) missing.push("QA_SUPABASE_ANON_KEY (or EXPO_PUBLIC_SUPABASE_ANON_KEY)");
for (const user of users) {
  if (!user.email) missing.push(`QA_USER_${user.label}_EMAIL`);
  if (!user.password) missing.push(`QA_USER_${user.label}_PASSWORD`);
}

if (missing.length > 0) {
  console.log("PENDING_ENV — live 2-account RLS check not executed.");
  console.log(`Project URL: ${url ? "set" : "MISSING"} · anon key: ${anonKey ? "set" : "MISSING"}`);
  console.log("Missing:");
  for (const name of missing) console.log(`  - ${name}`);
  console.log(
    "\nCreate two DISPOSABLE test accounts in the test project, set the QA_* variables above, then run:\n" +
      "  node scripts/qa-rls-check.mjs",
  );
  process.exit(0);
}

if (anonKey.startsWith("sb_secret_") || jwtRole(anonKey) === "service_role") {
  console.error(
    "REFUSING TO RUN: the supplied key is a service_role / secret key. This check must run with the anon (publishable) key only.",
  );
  process.exit(1);
}

// ---------- harness ----------
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  const suffix = detail ? ` — ${detail}` : "";
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${suffix}`);
}

function errorText(error) {
  if (!error) return "";
  const code = error.code ? ` [${error.code}]` : "";
  return `${String(error.message ?? error).slice(0, 140)}${code}`;
}

/** A cross-user read must return zero rows (RLS filters silently). */
function isBlockedRead({ data, error }) {
  if (error) return true;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return rows.length === 0;
}

/** A cross-user write must fail (RLS / guard trigger / CHECK) or touch 0 rows. */
function isBlockedWrite({ error, data }) {
  if (error) return true;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return rows.length === 0;
}

async function signIn({ label, email, password }) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session?.user) {
    throw new Error(`account ${label} sign-in failed: ${error?.message ?? "no session returned"}`);
  }
  return { client, id: data.session.user.id, label };
}

const stamp = `qa-rls-check-${Date.now()}`;
const probeBytes = new Uint8Array(Buffer.from(PROBE_PNG_BASE64, "base64"));
const cleanup = { tasks: [], jobs: [], notes: [], vault: [], avatars: [] };

let a;
let b;

try {
  a = await signIn(users[0]);
  b = await signIn(users[1]);
  record("both test accounts signed in", true, `A=${a.id.slice(0, 8)}… B=${b.id.slice(0, 8)}…`);
  if (a.id === b.id) {
    throw new Error("QA_USER_A and QA_USER_B are the same account — use two disposable accounts.");
  }

  // ---------- 1) Seed rows as B ----------
  const { data: bTask, error: bTaskError } = await b.client
    .from("tasks")
    .insert({ user_id: b.id, title: `${stamp}-task` })
    .select("id")
    .single();
  if (bTaskError || !bTask) throw new Error(`B could not create its own task: ${errorText(bTaskError)}`);
  cleanup.tasks.push({ client: b.client, id: bTask.id });
  record("B can create its own row (tasks)", true, `tasks.id=${bTask.id.slice(0, 8)}…`);

  const { data: bJob, error: bJobError } = await b.client
    .from("jobs")
    .insert({ user_id: b.id, name: `${stamp}-job`, pay_rate: 20 })
    .select("id")
    .single();
  if (bJobError || !bJob) throw new Error(`B could not create its own job: ${errorText(bJobError)}`);
  cleanup.jobs.push({ client: b.client, id: bJob.id });
  record("B can create its own row (jobs)", true, `jobs.id=${bJob.id.slice(0, 8)}…`);

  // ---------- 2) Table isolation: A against B's rows ----------
  const readB = await a.client.from("tasks").select("id, user_id").eq("id", bTask.id);
  record("A cannot SELECT B's task row", isBlockedRead(readB), errorText(readB.error));

  const updateB = await a.client
    .from("tasks")
    .update({ title: `${stamp}-hacked` })
    .eq("id", bTask.id)
    .select("id");
  record("A cannot UPDATE B's task row", isBlockedWrite(updateB), errorText(updateB.error));

  const deleteB = await a.client.from("tasks").delete().eq("id", bTask.id).select("id");
  record("A cannot DELETE B's task row", isBlockedWrite(deleteB), errorText(deleteB.error));

  const forgedTask = await a.client
    .from("tasks")
    .insert({ user_id: b.id, title: `${stamp}-forged` })
    .select("id");
  if (forgedTask.data?.[0]?.id) cleanup.tasks.push({ client: a.client, id: forgedTask.data[0].id });
  record("A cannot INSERT a task stamped with B's user_id", isBlockedWrite(forgedTask), errorText(forgedTask.error));

  const forgedNote = await a.client
    .from("notes")
    .insert({ user_id: b.id, title: `${stamp}-forged-note`, body: "x" })
    .select("id");
  if (forgedNote.data?.[0]?.id) cleanup.notes.push({ client: a.client, id: forgedNote.data[0].id });
  record("A cannot INSERT a note stamped with B's user_id", isBlockedWrite(forgedNote), errorText(forgedNote.error));

  const forgedShift = await a.client
    .from("work_shifts")
    .insert({ user_id: a.id, job_id: bJob.id, work_date: "2026-01-05", hours_worked: 1 })
    .select("id");
  record(
    "A cannot INSERT a work_shift pointing at B's job",
    isBlockedWrite(forgedShift),
    errorText(forgedShift.error),
  );

  const readBProfile = await a.client.from("profiles").select("user_id").eq("user_id", b.id);
  record("A cannot SELECT B's profile row", isBlockedRead(readBProfile), errorText(readBProfile.error));

  const allProfiles = await a.client.from("profiles").select("user_id");
  const profileRows = allProfiles.data ?? [];
  record(
    "A only ever sees its own profile row",
    !allProfiles.error && profileRows.length === 1 && profileRows[0].user_id === a.id,
    allProfiles.error ? errorText(allProfiles.error) : `${profileRows.length} row(s) visible`,
  );

  // ---------- 3) profiles.is_admin / access_tags are server-managed ----------
  const { data: aBefore } = await a.client
    .from("profiles")
    .select("is_admin, access_tags")
    .eq("user_id", a.id)
    .maybeSingle();
  const beforeAdmin = Boolean(aBefore?.is_admin);
  const beforeTags = Array.isArray(aBefore?.access_tags) ? aBefore.access_tags : [];

  const adminProbe = await a.client
    .from("profiles")
    .update({ is_admin: !beforeAdmin })
    .eq("user_id", a.id)
    .select("user_id");
  record(
    "A cannot change profiles.is_admin (guard trigger)",
    isBlockedWrite(adminProbe),
    adminProbe.error ? errorText(adminProbe.error) : "no error raised",
  );

  const nextTags = beforeTags.includes("admin")
    ? beforeTags.filter((tag) => tag !== "admin")
    : [...beforeTags, "admin"];
  const tagsProbe = await a.client
    .from("profiles")
    .update({ access_tags: nextTags })
    .eq("user_id", a.id)
    .select("user_id");
  record(
    "A cannot change profiles.access_tags (guard trigger)",
    isBlockedWrite(tagsProbe),
    tagsProbe.error ? errorText(tagsProbe.error) : "no error raised",
  );

  const { data: aAfter } = await a.client
    .from("profiles")
    .select("is_admin, access_tags")
    .eq("user_id", a.id)
    .maybeSingle();
  const afterTags = Array.isArray(aAfter?.access_tags) ? aAfter.access_tags : [];
  record(
    "A's profile stayed unchanged after the guard probes",
    Boolean(aAfter?.is_admin) === beforeAdmin &&
      afterTags.length === beforeTags.length &&
      afterTags.every((tag) => beforeTags.includes(tag)),
    `is_admin=${Boolean(aAfter?.is_admin)} access_tags=[${afterTags.join(",")}]`,
  );

  // ---------- 4) Storage isolation (private `vault` + `avatars` buckets) ----------
  const vaultPath = `${b.id}/qa-${stamp}.png`;
  const avatarPath = `${b.id}/qa-${stamp}.png`;

  const bVaultUpload = await b.client.storage
    .from("vault")
    .upload(vaultPath, probeBytes, { contentType: "image/png", upsert: false });
  if (bVaultUpload.error) throw new Error(`B could not upload to vault: ${errorText(bVaultUpload.error)}`);
  cleanup.vault.push({ client: b.client, path: vaultPath });
  record("B can upload to its own vault folder", true, vaultPath.replace(b.id, "<B.uid>"));

  const bAvatarUpload = await b.client.storage
    .from("avatars")
    .upload(avatarPath, probeBytes, { contentType: "image/png", upsert: false });
  if (bAvatarUpload.error) throw new Error(`B could not upload to avatars: ${errorText(bAvatarUpload.error)}`);
  cleanup.avatars.push({ client: b.client, path: avatarPath });
  record("B can upload to its own avatars folder", true, avatarPath.replace(b.id, "<B.uid>"));

  const aSignB = await a.client.storage.from("vault").createSignedUrl(vaultPath, 60);
  record(
    "A cannot create a signed URL for B's vault object",
    Boolean(aSignB.error) || !aSignB.data?.signedUrl,
    errorText(aSignB.error),
  );

  const aDownloadB = await a.client.storage.from("vault").download(vaultPath);
  record(
    "A cannot download B's vault object",
    Boolean(aDownloadB.error) || !aDownloadB.data,
    errorText(aDownloadB.error),
  );

  const aListB = await a.client.storage.from("vault").list(b.id, { limit: 20 });
  record(
    "A cannot list B's vault folder",
    !aListB.data || aListB.data.length === 0,
    aListB.error ? errorText(aListB.error) : `${(aListB.data ?? []).length} entry(ies) visible`,
  );

  const aOverwriteB = await a.client.storage
    .from("vault")
    .upload(vaultPath, probeBytes, { contentType: "image/png", upsert: true });
  record("A cannot overwrite B's vault object", Boolean(aOverwriteB.error), errorText(aOverwriteB.error));

  const intruderPath = `${b.id}/qa-${stamp}-intruder.png`;
  const aUploadIntoB = await a.client.storage
    .from("vault")
    .upload(intruderPath, probeBytes, { contentType: "image/png", upsert: false });
  if (!aUploadIntoB.error) cleanup.vault.push({ client: a.client, path: intruderPath });
  record("A cannot upload into B's vault folder", Boolean(aUploadIntoB.error), errorText(aUploadIntoB.error));

  const aAvatarSignB = await a.client.storage.from("avatars").createSignedUrl(avatarPath, 60);
  record(
    "A cannot create a signed URL for B's avatar object",
    Boolean(aAvatarSignB.error) || !aAvatarSignB.data?.signedUrl,
    errorText(aAvatarSignB.error),
  );

  const aRemoveB = await a.client.storage.from("vault").remove([vaultPath]);
  record(
    "A cannot delete B's vault object",
    Boolean(aRemoveB.error) || (aRemoveB.data ?? []).length === 0,
    aRemoveB.error ? errorText(aRemoveB.error) : `${(aRemoveB.data ?? []).length} object(s) removed`,
  );

  const aRemoveAvatarB = await a.client.storage.from("avatars").remove([avatarPath]);
  record(
    "A cannot delete B's avatar object",
    Boolean(aRemoveAvatarB.error) || (aRemoveAvatarB.data ?? []).length === 0,
    aRemoveAvatarB.error ? errorText(aRemoveAvatarB.error) : `${(aRemoveAvatarB.data ?? []).length} object(s) removed`,
  );

  const bStillThere = await b.client.storage.from("vault").download(vaultPath);
  record(
    "B's vault object still exists after A's delete attempt",
    !bStillThere.error && Boolean(bStillThere.data),
    errorText(bStillThere.error),
  );

  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks PASSED.`);
} catch (error) {
  record("run completed without an unexpected error", false, error?.message ?? String(error));
  process.exitCode = 1;
} finally {
  await cleanupAll();
  const failed = results.filter((r) => !r.ok);
  console.log(
    failed.length === 0
      ? "\nRESULT: PASS — no cross-account read, write or Storage access observed."
      : `\nRESULT: FAIL — ${failed.length} check(s) failed.`,
  );
  if (failed.length > 0) process.exitCode = 1;
}

/** Best-effort removal of every probe row / object this run created. */
async function cleanupAll() {
  const signedIn = [a, b].filter(Boolean);
  for (const { client, id } of cleanup.tasks) {
    for (const candidate of [client, ...signedIn]) {
      try {
        await candidate.from("tasks").delete().eq("id", id);
      } catch {
        /* best effort */
      }
    }
  }
  for (const { client, id } of cleanup.notes) {
    for (const candidate of [client, ...signedIn]) {
      try {
        await candidate.from("notes").delete().eq("id", id);
      } catch {
        /* best effort */
      }
    }
  }
  for (const { client, id } of cleanup.jobs) {
    for (const candidate of [client, ...signedIn]) {
      try {
        await candidate.from("jobs").delete().eq("id", id);
      } catch {
        /* best effort */
      }
    }
  }
  for (const { client, path } of cleanup.vault) {
    for (const candidate of [client, ...signedIn]) {
      try {
        await candidate.storage.from("vault").remove([path]);
      } catch {
        /* best effort */
      }
    }
  }
  for (const { client, path } of cleanup.avatars) {
    for (const candidate of [client, ...signedIn]) {
      try {
        await candidate.storage.from("avatars").remove([path]);
      } catch {
        /* best effort */
      }
    }
  }
  for (const session of signedIn) {
    try {
      await session.client.auth.signOut({ scope: "local" });
    } catch {
      /* best effort */
    }
  }
}

