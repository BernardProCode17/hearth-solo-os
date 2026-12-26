import { Platform } from "react-native";
import { File } from "expo-file-system";

import { decodeBase64Bytes } from "@/lib/base64";
import { devLog, getErrorDetail } from "@/lib/devLog";

/**
 * Read the bytes of a picked local file (v1.5.3 → v1.14.1).
 *
 * On native the global `fetch` is `expo/fetch`: its file-URL interceptor
 * answers a local URI it cannot resolve with a 404 whose body is the 14-byte
 * text "File not found" instead of throwing, so `fetch(uri)` is never used for
 * a picked file. `expo-file-system`'s `File.arrayBuffer()` reads the real
 * bytes for `file://` paths, but Android's document picker can also hand back
 * a `content://` (SAF) URI — e.g. Google Drive / Downloads / "Documents" — and
 * the `File` class cannot open those (`Paths.join` + native `validatePath`
 * throws), which used to surface as a generic "Could not read the selected
 * file." banner. Native reads therefore try, in order:
 *
 *   1. `File(uri).arrayBuffer()` for `file://` URIs (the fast path).
 *   2. `expo-file-system/legacy` `copyAsync` into the app cache directory
 *      (handles `content://` / SAF URIs on Android), then read the `file://`
 *      copy and delete it.
 *   3. `readAsStringAsync(uri, { encoding: Base64 })` + a tiny pure base64
 *      decoder as the last resort.
 *
 * On web the picker yields blob:/data: URLs, so the browser `fetch` is kept
 * with an explicit `response.ok` check. Every attempt's real error is logged
 * in `__DEV__` and returned to the caller so the banner can show the detail.
 */

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function isFileUri(uri: string): boolean {
  return /^file:\/\//i.test(uri);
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

/** Strategy 2: legacy copy → read the `file://` cache copy → delete it. */
async function readViaCacheCopy(uri: string): Promise<ArrayBuffer> {
  const copyPath = await copyUriToCache(uri);
  try {
    return await new File(copyPath).arrayBuffer();
  } finally {
    await removeCacheFile(copyPath);
  }
}

/** Strategy 3: legacy base64 read → bytes. */
async function readViaBase64(uri: string): Promise<ArrayBuffer> {
  const legacy = await loadLegacyFileSystem();
  const base64 = await legacy.readAsStringAsync(uri, {
    encoding: legacy.EncodingType.Base64,
  });
  return toArrayBuffer(decodeBase64Bytes(base64));
}

/** Read a native picked file with the strategy chain; throws the real detail. */
export async function readNativeFileBytes(uri: string): Promise<ArrayBuffer> {
  const reasons: string[] = [];

  if (isFileUri(uri)) {
    try {
      return await new File(uri).arrayBuffer();
    } catch (error) {
      reasons.push(`File(): ${getErrorDetail(error)}`);
    }
  }

  try {
    return await readViaCacheCopy(uri);
  } catch (error) {
    reasons.push(`cache copy: ${getErrorDetail(error)}`);
  }

  try {
    return await readViaBase64(uri);
  } catch (error) {
    reasons.push(`base64: ${getErrorDetail(error)}`);
  }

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
