/**
 * Pure base64 helpers (v1.14.1) with zero runtime dependencies so they can be
 * executed directly with Node. Used by the picked-file reader fallback
 * (`readAsStringAsync(..., Base64)` → bytes) without relying on `Buffer` or
 * `atob` being present on every React Native runtime.
 */

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const BASE64_LOOKUP: Int16Array = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let index = 0; index < BASE64_ALPHABET.length; index += 1) {
    table[BASE64_ALPHABET.charCodeAt(index)] = index;
  }
  return table;
})();

/** Decode a base64 string (standard alphabet, optional padding) into bytes. */
export function decodeBase64Bytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, "");
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  const expected = Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
  const bytes = new Uint8Array(expected);
  let buffer = 0;
  let bits = 0;
  let written = 0;
  for (let index = 0; index < clean.length; index += 1) {
    const code = clean.charCodeAt(index);
    if (code === 61) break; // "=" padding
    const value = code < 128 ? BASE64_LOOKUP[code] : -1;
    if (value === undefined || value < 0) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      if (written < bytes.length) {
        bytes[written] = (buffer >> bits) & 0xff;
        written += 1;
      }
    }
  }
  return written === bytes.length ? bytes : bytes.slice(0, written);
}
