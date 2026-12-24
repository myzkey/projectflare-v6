import { type ComponentType, createElement, lazy, useEffect } from "react";

const loaders: Array<() => Promise<unknown>> = [];

export type LazyPage<Props> = ComponentType<Props> & {
  /** Starts loading its code now, e.g. when a page that leads to it opens. */
  preload(): Promise<unknown>;
};

/**
 * A page whose code loads when it is first shown, so the first screen does not wait for every page. Its slices
 * declare their translations as they load (see defineNamespace). Once its code is in, it shows at once: it does
 * not wait (suspend) again, not even the first time it is shown after being loaded ahead.
 */
export function lazyPage<Props extends object>(load: () => Promise<ComponentType<Props>>): LazyPage<Props> {
  let loaded: ComponentType<Props> | null = null;
  let loading: Promise<ComponentType<Props>> | null = null;
  const preload = () => {
    loading ??= load().then(
      (component) => (loaded = component),
      (error: unknown) => {
        // A failed load (e.g. offline) is tried again the next time.
        loading = null;
        throw error;
      },
    );
    return loading;
  };
  loaders.push(preload);
  const Lazy = lazy(async () => ({ default: await preload() }));
  const Page = (props: Props) => createElement(loaded ?? Lazy, props);
  return Object.assign(Page, { preload });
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
