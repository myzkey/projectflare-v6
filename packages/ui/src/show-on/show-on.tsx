import type { ReactNode } from "react";

export type ScreenKind = "phone" | "tablet" | "desktop";

/** `display: contents` where shown, so the children lay out as if the wrapper were not there. */
const visibleClass: Record<string, string> = {
  phone: "contents md:hidden",
  tablet: "hidden md:max-lg:contents",
  desktop: "hidden lg:contents",
  "phone,tablet": "contents lg:hidden",
  "desktop,tablet": "hidden md:contents",
  "desktop,phone": "contents md:max-lg:hidden",
  "desktop,phone,tablet": "contents",
};

/**
 * Shows its children only on some screen sizes (docs/design.md, "Responsive": phones below md, tablets md–lg,
 * desktops from lg), by CSS alone. For the few places where a screen size needs other content, not only another
 * arrangement; both versions stay in the document, so keep interactive duplicates out of them where possible.
 */
export function ShowOn({ on, inline, children }: { on: ScreenKind[]; inline?: boolean; children: ReactNode }) {
  const className = visibleClass[[...new Set(on)].sort().join(",")] ?? "contents";
  return inline ? <span className={className}>{children}</span> : <div className={className}>{children}</div>;
}
