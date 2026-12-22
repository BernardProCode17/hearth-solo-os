import { Platform } from "react-native";
import { File } from "expo-file-system";

/**
 * Read the bytes of a picked local file (v1.5.3).
 *
 * On native (Expo SDK 58) the global `fetch` is `expo/fetch`: its file-URL
 * interceptor answers a local URI it cannot resolve with a 404 whose body is
 * the 14-byte text "File not found" instead of throwing, and the old
 * `fetch(uri).arrayBuffer()` uploaders uploaded that body as the image.
 * `expo-file-system`'s `File.arrayBuffer()` reads the real bytes (and throws
 * when the file is missing), so a native upload can never send an HTTP error
 * body. On web the picker yields blob:/data: URLs, so the browser `fetch` is
 * kept with an explicit `response.ok` check.
 */
export async function readPickedFileBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.arrayBuffer();
  }
  const file = new File(uri);
  return file.arrayBuffer();
}
