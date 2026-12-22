import { useSyncExternalStore } from "react";

export type Notice = { tone: "error" | "success"; text: string; id: number };

let current: Notice | null = null;
let nextId = 1;
let dismissTimer: ReturnType<typeof setTimeout> | undefined;

/** How long a success stays on screen. Errors stay until they are dismissed. */
export const successNoticeMs = 4000;
const listeners = new Set<() => void>();

function publish(notice: Notice | null) {
  clearTimeout(dismissTimer);
  current = notice;
  if (notice?.tone === "success") {
    dismissTimer = setTimeout(() => {
      if (current?.id === notice.id) publish(null);
    }, successNoticeMs);
  }
  for (const listener of listeners) listener();
}

/** One message at a time for the app's toast: an error, or the result of an action (which goes by itself). */
export const notify = {
  error(error: unknown) {
    const text = error instanceof Error ? error.message : typeof error === "string" ? error : "";
    publish({ tone: "error", text, id: nextId++ });
  },
  success(text: string) {
    publish({ tone: "success", text, id: nextId++ });
  },
  clear() {
    publish(null);
  },
};

export function useNotice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
