import { useSyncExternalStore } from "react";

// Matches Tailwind's lg breakpoint, where the editor shows its desktop layout.
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export const isDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;

export function useIsDesktop() {
  return useSyncExternalStore(subscribe, isDesktop, () => true);
}
