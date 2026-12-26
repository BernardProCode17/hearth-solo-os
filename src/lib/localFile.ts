import { Platform } from "react-native";
import { File } from "expo-file-system";

import { decodeBase64Bytes } from "@/lib/base64";
import { devLog, getErrorDetail } from "@/lib/devLog";

/**
 * Read the bytes of a picked local file (v1.5.3 → v1.14.1 → v1.14.2).
 *
 * v1.14.2 (Expo Go Android hotfix): `DocumentPicker` now runs with
 * `copyToCacheDirectory: false`, so Android hands back the granted
 * `content://` URI directly. Expo Go's `expo-file-system` cannot read the
 * `host.exp.exponent/cache/DocumentPicker/...` copies (Missing 'READ'
 * permission / isn't readable), and the `File` class cannot open a
 * `content://` URI at all — so native reads now go:
 *
 *   1. `fetch(uri)` → `arrayBuffer()` (works on `content://` in React Native
 *      without touching `ExponentFileSystem`'s sandbox checks).
 *   2. `XMLHttpRequest` with `responseType = "arraybuffer"` (non-fetch path).
 *   3. `expo-file-system`: `File(uri).bytes()` (file:// paths),
 *      `expo-file-system/legacy` `copyAsync` into the app cache directory +
 *      read the copy (deleted afterwards), then `readAsStringAsync(…, Base64)`
 *      + the pure base64 decoder.
 *
 * On web the picker yields blob:/data: URLs, so the browser `fetch` is kept
 * with an explicit `response.ok` check. Every attempt's real error is logged
 * in `__DEV__` and returned to the caller so the banner can show the detail.
 */

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function loadLegacyFileSystem() {
  return await import("expo-file-system/legacy");
}

/** Copy a `content://` / SAF URI into the app cache and return the cache path. */
async function copyUriToCache(uri: string): Promise<string> {
  const legacy = await loadLegacyFileSystem();
  const cacheRoot = legacy.cacheDirectory;
  if (!cacheRoot) throw new Error("No cache directory is available on this device.");
  const target = `${cacheRoot}keepwell-pick-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.bin`;
  await legacy.copyAsync({ from: uri, to: target });
  return target;
}

async function removeCacheFile(path: string): Promise<void> {
  try {
    const legacy = await loadLegacyFileSystem();
    await legacy.deleteAsync(path, { idempotent: true });
  } catch {
    // Best-effort cleanup — a leftover cache file is harmless.
  }
}

/** Strategy 1: `fetch(uri)` → arrayBuffer (content:// safe in React Native). */
async function readViaFetch(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  if (!buffer || buffer.byteLength === 0) {
    throw new Error("Empty response body");
  }
  return buffer;
}

/** Strategy 2: XMLHttpRequest with `responseType = "arraybuffer"`. */
function readViaXhr(uri: string): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    if (typeof XMLHttpRequest === "undefined") {
      reject(new Error("XMLHttpRequest is unavailable"));
      return;
    }
    try {
      const request = new XMLHttpRequest();
      request.open("GET", uri, true);
      request.responseType = "arraybuffer";
      request.onload = () => {
        const status = request.status;
        const ok = (status >= 200 && status < 300) || status === 0;
        const buffer = request.response as ArrayBuffer | null;
        if (ok && buffer && buffer.byteLength > 0) {
          resolve(buffer);
          return;
        }
        reject(new Error(ok ? "Empty response body" : `HTTP ${status}`));
      };
      request.onerror = () => reject(new Error("XHR request failed"));
      request.onabort = () => reject(new Error("XHR request aborted"));
      request.send();
    } catch (error) {
      reject(error);
    }
  });
}

/** Strategy 3a: expo-file-system `File.bytes()` (file:// paths). */
async function readViaFileBytes(uri: string): Promise<ArrayBuffer> {
  const bytes = await new File(uri).bytes();
  return toArrayBuffer(bytes);
}

/** Strategy 3b: legacy copy into the app cache → read the copy → delete it. */
async function readViaCacheCopy(uri: string): Promise<ArrayBuffer> {
  const copyPath = await copyUriToCache(uri);
  try {
    const bytes = await new File(copyPath).bytes();
    return toArrayBuffer(bytes);
  } finally {
    await removeCacheFile(copyPath);
  }
}

/** Strategy 3c: legacy base64 read → bytes. */
async function readViaBase64(uri: string): Promise<ArrayBuffer> {
  const legacy = await loadLegacyFileSystem();
  const base64 = await legacy.readAsStringAsync(uri, {
    encoding: legacy.EncodingType.Base64,
  });
  return toArrayBuffer(decodeBase64Bytes(base64));
}

/** Run one read strategy, recording its real error when it fails. */
async function attempt(
  label: string,
  run: () => Promise<ArrayBuffer>,
  reasons: string[],
): Promise<ArrayBuffer | null> {
  try {
    const buffer = await run();
    if (buffer && buffer.byteLength > 0) return buffer;
    reasons.push(`${label}: empty response`);
  } catch (error) {
    reasons.push(`${label}: ${getErrorDetail(error)}`);
  }
  return null;
}

/**
 * Read a native picked file with the strategy chain (fetch → XHR →
 * expo-file-system) and throw the joined real reasons when every attempt fails.
 */
export async function readNativeFileBytes(uri: string): Promise<ArrayBuffer> {
  const reasons: string[] = [];

  const fromFetch = await attempt("fetch", () => readViaFetch(uri), reasons);
  if (fromFetch) return fromFetch;

  const fromXhr = await attempt("xhr", () => readViaXhr(uri), reasons);
  if (fromXhr) return fromXhr;

  const fromFile = await attempt("file", () => readViaFileBytes(uri), reasons);
  if (fromFile) return fromFile;

  const fromCopy = await attempt("cache copy", () => readViaCacheCopy(uri), reasons);
  if (fromCopy) return fromCopy;

  const fromBase64 = await attempt("base64", () => readViaBase64(uri), reasons);
  if (fromBase64) return fromBase64;

  const detail = reasons.join(" | ");
  devLog("Could not read a picked file", { uri, detail });
  throw new Error(detail);
}

export async function readPickedFileBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.arrayBuffer();
  }
  const trimmed = uri.trim();
  if (trimmed.length === 0) {
    throw new Error("The selected file has no path.");
  }
  return await readNativeFileBytes(trimmed);
}
