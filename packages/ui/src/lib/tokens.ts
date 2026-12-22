export type Space = "none" | "xs" | "sm" | "md" | "lg" | "xl";

export const gapClass: Record<Space, string> = {
  none: "gap-0",
  xs: "gap-1",
  sm: "gap-2",
  md: "gap-3",
  lg: "gap-4",
  xl: "gap-6",
};

export type Tone = "default" | "muted" | "subtle" | "brand" | "success" | "warning" | "danger" | "info";

export const toneTextClass: Record<Tone, string> = {
  default: "text-fg",
  muted: "text-fg-muted",
  subtle: "text-fg-subtle",
  brand: "text-accent",
  success: "text-done",
  warning: "text-hold",
  danger: "text-danger",
  info: "text-doing",
};

export const fieldClass =
  "block w-full min-w-0 rounded-md border border-control bg-surface px-2.5 py-1.5 text-base text-fg outline-none transition placeholder:text-zinc-400 hover:border-line-strong focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:hover:border-danger group-data-invalid/field:border-danger group-data-invalid/field:hover:border-danger max-md:text-lg";
