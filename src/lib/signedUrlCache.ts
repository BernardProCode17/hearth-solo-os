import { AVATAR_SIGNED_URL_EXPIRES_IN, getAvatarSignedUrl } from "@/lib/profile";
import { getVaultSignedUrl } from "@/lib/vaultStorage";

/**
 * Lightweight in-memory signed-URL cache (v1.5 UI 3, audit M3): avoids
 * re-creating Supabase signed URLs for the same private object on every
 * re-render or re-mount. Entries expire shortly before the signed URL itself,
 * so a stale link is never handed out. Memory only — nothing is persisted and
 * nothing is logged.
 */

type Bucket = "vault" | "avatars";

interface CacheEntry {
  url: string;
  expiresAt: number;
}

/** Refresh cached URLs this many ms before the signed URL itself expires. */
const EXPIRY_SKEW_MS = 60_000;

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<string>>();

function cacheKey(bucket: Bucket, path: string, expiresIn: number): string {
  return `${bucket}:${path}:${expiresIn}`;
}

function dropKeysForPath(storagePath: string): void {
  const needle = `:${storagePath}:`;
  for (const key of [...cache.keys()]) {
    if (key.includes(needle)) cache.delete(key);
  }
  for (const key of [...inflight.keys()]) {
    if (key.includes(needle)) inflight.delete(key);
  }
}

async function resolveSignedUrl(
  bucket: Bucket,
  storagePath: string,
  expiresIn: number,
  resolver: (path: string, ttl: number) => Promise<string>,
): Promise<string> {
  const key = cacheKey(bucket, storagePath, expiresIn);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.url;

  const pending = inflight.get(key);
  if (pending) return pending;

  const request = resolver(storagePath, expiresIn)
    .then((url) => {
      cache.set(key, {
        url,
        expiresAt: now + Math.max(0, expiresIn * 1000 - EXPIRY_SKEW_MS),
      });
      return url;
    })
    .finally(() => {
      inflight.delete(key);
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
 * or focus/refresh bump to bypass the cache once (re-renders still reuse it).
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

/** Drop cached signed URLs for an object path (after upload/replace/remove). */
export function invalidateSignedUrl(storagePath: string): void {
  if (!storagePath) return;
  dropKeysForPath(storagePath);
}

/** Drop every cached signed URL (sign-out / tests). */
export function clearSignedUrlCache(): void {
  cache.clear();
  inflight.clear();
}

/** Number of live cache entries (diagnostics/tests). */
export function getSignedUrlCacheSize(): number {
  return cache.size;
}
