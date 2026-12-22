import { useSyncExternalStore } from "react";

/**
 * Whether a CSS media query matches, kept up to date. Prefer CSS breakpoints; use this only where the code itself
 * must know the width (e.g. how many days a chart shows). Without `matchMedia` (tests, server) it is `fallback`.
 */
export function useMediaQuery(query: string, fallback = false) {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}

export type ScreenSize = "phone" | "tablet" | "desktop";

/**
 * The screen size by the breakpoints of docs/design.md ("Responsive"): phones below md (768px), tablets md–lg,
 * desktops from lg (1024px). Desktop where it cannot be told.
 */
export function useScreenSize(): ScreenSize {
  const phone = useMediaQuery("(max-width: 767.98px)");
  const tablet = useMediaQuery("(min-width: 768px) and (max-width: 1023.98px)");
  return phone ? "phone" : tablet ? "tablet" : "desktop";
}
