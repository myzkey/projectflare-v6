import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export type DisclosureProps = {
  /** The always visible line that opens and closes the content. */
  summary: string;
  children: ReactNode;
  defaultOpen?: boolean;
};

/**
 * Rarely needed settings behind a small toggle (a native <details>).
 * Form controls inside are still part of the form while it is closed.
 */
export function Disclosure({ summary, children, defaultOpen = false }: DisclosureProps) {
  return (
    <details open={defaultOpen} className="group/disclosure min-w-0 text-base">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded text-sm font-medium text-fg-muted select-none hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-3.5 shrink-0 transition-transform group-open/disclosure:rotate-90 rtl:-scale-x-100 rtl:group-open/disclosure:rotate-90"
        />
        {summary}
      </summary>
      <div className="mt-3 grid min-w-0 gap-3">{children}</div>
    </details>
  );
}
