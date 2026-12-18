import { router, type Href } from "expo-router";

/**
 * Navigate back when there is history (the normal push flow); otherwise
 * replace with a sensible fallback so deep-linked screens stay navigable.
 */
export function goBackOr(fallback: Href): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
