import { AVATAR_SIGNED_URL_EXPIRES_IN, getAvatarSignedUrl } from "@/lib/profile";
import { getVaultSignedUrl } from "@/lib/vaultStorage";

/**
 * Lightweight in-memory signed-URL cache (v1.5 UI 3, hardened in v1.5.2):
 * avoids re-creating Supabase signed URLs for the same private object on every
 * re-render or re-mount. Entries expire shortly before the signed URL itself,
 * a rejected request is never cached, and a per-key generation counter makes
 * sure a forced refresh (or invalidation) can never be overwritten by an older
 * request that finishes late. Memory only - nothing is persisted or logged.
 */

type Bucket = "vault" | "avatars";

interface CacheEntry {
  url: string;
  expiresAt: number;
}

/** Refresh cached URLs this many ms before the signed URL itself expires. */
const EXPIRY_SKEW_MS = 60_000;
/** Never store an entry that would expire almost immediately. */
const MIN_CACHE_MS = 5_000;

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<string>>();
const generations = new Map<string, number>();

function cacheKey(bucket: Bucket, path: string, expiresIn: number): string {
  return `${bucket}:${path}:${expiresIn}`;
}

function bumpGeneration(key: string): void {
  generations.set(key, (generations.get(key) ?? 0) + 1);
}

function dropKeysForPath(storagePath: string): void {
  const needle = `:${storagePath}:`;
  for (const key of [...cache.keys()]) {
    if (key.includes(needle)) {
      cache.delete(key);
      bumpGeneration(key);
    }
  }
  for (const key of [...inflight.keys()]) {
    if (key.includes(needle)) {
      inflight.delete(key);
      bumpGeneration(key);
    }
  }
}

async function resolveSignedUrl(
  bucket: Bucket,
  storagePath: string,
  expiresIn: number,
  resolver: (path: string, ttl: number) => Promise<string>,
): Promise<string> {
  const key = cacheKey(bucket, storagePath, expiresIn);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.url;

  const pending = inflight.get(key);
  if (pending) return pending;

  // Any invalidation / forced refresh while this request is in flight bumps the
  // generation, so a late (older) response never lands in the cache.
  const generation = generations.get(key) ?? 0;
  let request: Promise<string>;
  request = resolver(storagePath, expiresIn)
    .then((url) => {
      const ttlMs = Math.max(0, expiresIn * 1000 - EXPIRY_SKEW_MS);
      if (ttlMs >= MIN_CACHE_MS && (generations.get(key) ?? 0) === generation) {
        cache.set(key, { url, expiresAt: Date.now() + ttlMs });
      }
      return url;
    })
    .finally(() => {
      // Only clear the entry when it still belongs to this request: a forced
      // refresh may have replaced it with a newer in-flight promise.
      if (inflight.get(key) === request) inflight.delete(key);
    });
  inflight.set(key, request);
  return request;
}

/** Signed URL for a private `vault` object path (shared across thumbnails). */
export function getCachedVaultSignedUrl(storagePath: string, expiresIn = 300): Promise<string> {
  return resolveSignedUrl("vault", storagePath, expiresIn, (path, ttl) =>
    getVaultSignedUrl(path, ttl),
  );
}

/**
 * Signed URL for a private `avatars` object path. Pass `force` after an upload
 * or a failed load to bypass the cached URL once (re-renders still reuse it).
 */
export function getCachedAvatarSignedUrl(
  storagePath: string,
  options: { force?: boolean } = {},
): Promise<string> {
  if (options.force) dropKeysForPath(storagePath);
  return resolveSignedUrl("avatars", storagePath, AVATAR_SIGNED_URL_EXPIRES_IN, (path, ttl) =>
    getAvatarSignedUrl(path, ttl),
  );
}

/** Drop cached signed URLs for an object path (after upload/replace/remove/error). */
export function invalidateSignedUrl(storagePath: string): void {
  if (!storagePath) return;
  dropKeysForPath(storagePath);
}

/** Drop every cached signed URL (sign-out / tests). */
export function clearSignedUrlCache(): void {
  cache.clear();
  inflight.clear();
  generations.clear();
}

/** Number of live cache entries (diagnostics/tests). */
export function getSignedUrlCacheSize(): number {
  return cache.size;
}
