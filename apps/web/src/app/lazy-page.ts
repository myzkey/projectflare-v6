import { type ComponentType, lazy, useEffect } from "react";

const loaders: Array<() => Promise<unknown>> = [];

/**
 * A page whose code loads when it is first shown, so the first screen does not wait for every page. Its slices
 * declare their translations as they load (see defineNamespace).
 */
export function lazyPage<Props>(load: () => Promise<ComponentType<Props>>) {
  loaders.push(load);
  return lazy(async () => ({ default: await load() }));
}

/** Once the first screen is up and the browser is idle, loads the other pages, so opening one does not wait. */
export function usePrefetchPages() {
  useEffect(() => {
    const prefetch = () => {
      for (const load of loaders) void load().catch(() => {});
    };
    // Safari has no requestIdleCallback: a moment after the first screen instead.
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prefetch, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(prefetch, 2000);
    return () => clearTimeout(id);
  }, []);
}
