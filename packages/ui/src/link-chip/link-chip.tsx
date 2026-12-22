import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

/** A link to another site (an issue, a pull request), as a small bordered chip that opens in a new tab. */
export function LinkChip({ href, icon, children }: { href: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-line px-2 py-1 text-sm text-[#33332f] no-underline transition hover:bg-hover hover:text-fg [&_svg]:size-3.5 [&_svg]:shrink-0"
    >
      {icon ?? <ExternalLink aria-hidden />}
      <span className="truncate">{children}</span>
    </a>
  );
}
