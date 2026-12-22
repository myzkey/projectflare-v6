import { useCallback, useSyncExternalStore } from "react";

/**
 * Layout choices that are each person's own (the order of their projects, the cards on a project's overview). They
 * stay in this browser: nobody else's view changes, and nothing is sent to the server.
 */
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, parse: (value: unknown) => T): T {
  let raw: string | null = null;
  try {
    raw = globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    // Storage may be unavailable (private mode): the default layout is used.
  }
  const cached = cache.get(key);
  if (cached && cached.raw === raw) return cached.value as T;
  let value: T;
  try {
    value = parse(raw === null ? null : JSON.parse(raw));
  } catch {
    value = parse(null);
  }
  cache.set(key, { raw, value });
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Other tabs of the app.
  globalThis.addEventListener?.("storage", listener);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.("storage", listener);
  };
}

/** A value kept in this browser under `key`, shared by every component that reads it. `null` removes it. */
export function usePersonalSetting<T>(key: string, parse: (value: unknown) => T): [T, (next: T | null) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, parse),
    () => parse(null),
  );
  const set = useCallback(
    (next: T | null) => {
      try {
        if (next === null) globalThis.localStorage?.removeItem(key);
        else globalThis.localStorage?.setItem(key, JSON.stringify(next));
      } catch {
        // Not kept, but still applied until the page is left.
      }
      for (const listener of listeners) listener();
    },
    [key],
  );
  return [value, set];
}

/** A list of ids from storage; anything else counts as none. */
export function parseIdList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

/** The items in the saved order. Items the order does not name (e.g. new projects) follow, as they came. */
export function applyOrder<T>(items: readonly T[], order: readonly string[], id: (item: T) => string): T[] {
  const rank = new Map(order.map((value, index) => [value, index]));
  return items
    .map((item, index) => ({ item, index, rank: rank.get(id(item)) ?? order.length + index }))
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.item);
}

/** The ids with `id` moved to `index` (clamped to the list). */
export function moveId(ids: readonly string[], id: string, index: number): string[] {
  const rest = ids.filter((value) => value !== id);
  if (rest.length === ids.length) return [...ids];
  const at = Math.max(0, Math.min(index, rest.length));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
