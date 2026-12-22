import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/**
 * A one-line, tinted button that leads to something waiting for the person (e.g. "3 notifications for you"),
 * with an icon before the text and small extras (avatars) before the chevron.
 */
export function NoticeLink(props: { icon?: ReactNode; children: ReactNode; trailing?: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      className="flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg bg-accent-bg px-3 text-start text-base text-[#5c2a0e] transition hover:brightness-[0.98] focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none [&>svg]:shrink-0"
      onClick={props.onClick}
    >
      {props.icon && <span className="flex shrink-0 text-accent [&_svg]:size-[18px]">{props.icon}</span>}
      <span className="min-w-0 flex-1 truncate">{props.children}</span>
      {props.trailing && <span className="flex shrink-0 items-center">{props.trailing}</span>}
      <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
    </button>
  );
}
