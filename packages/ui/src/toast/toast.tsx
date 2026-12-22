import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const toneClass = {
  success: "border-[#cfe6d5] bg-done-bg text-done",
  error: "border-[#f1c4be] bg-danger-bg text-danger",
  warning: "border-[#f0dcae] bg-hold-bg text-hold",
} as const;

const toneIcon = {
  success: CircleCheck,
  error: CircleAlert,
  warning: TriangleAlert,
} as const;

export type ToastProps = {
  tone?: keyof typeof toneClass;
  children: ReactNode;
  action?: { label: string; onClick(): void };
  /** Several controls at the end instead of one action, e.g. small <Button>s. */
  actions?: ReactNode;
  /** Announce politely to assistive technology. */
  live?: boolean;
  /** Inside a <ToastRegion>: floats over the page with a shadow, without the space below it. */
  floating?: boolean;
};

/** A one-line message in a tinted band: the result of an action, a warning or an error. */
export function Toast({ tone = "success", children, action, actions, live = false, floating = false }: ToastProps) {
  const Icon = toneIcon[tone];
  return (
    <div
      role={live ? "status" : undefined}
      className={cn(
        "flex min-h-10 min-w-0 animate-rise-in items-center gap-2.5 max-md:flex-wrap rounded-lg border py-1.5 ps-3 pe-1.5 text-base",
        toneClass[tone],
        floating ? "pointer-events-auto w-full shadow-panel" : "mb-4",
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <div className="min-w-0 flex-1 text-fg max-md:min-w-[12rem]">{children}</div>
      {action && (
        <button
          type="button"
          className="h-7 shrink-0 cursor-pointer rounded-md px-2.5 max-md:h-tap text-sm font-medium whitespace-nowrap text-fg hover:bg-black/5"
          onClick={action.onClick}
        >
          {action.label}
        </button>
      )}
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}

/**
 * Where messages about the whole app appear (a link copied, offline, an update): floating at the bottom of the
 * screen, so the page under them does not move. Phones: centred above the tab bar. Wider: at the start, next to the
 * sidebar, clear of panels docked at the end (task details and their comment box). Put <Toast floating> inside.
 */
export function ToastRegion({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+0.75rem)] z-40 flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-start md:ps-[calc(var(--sidebar)+1.5rem)]">
      <div className="grid w-full max-w-md gap-2">{children}</div>
    </div>
  );
}
