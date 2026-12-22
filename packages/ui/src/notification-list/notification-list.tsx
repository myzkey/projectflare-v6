import type { ReactNode } from "react";
import { Avatar } from "../avatar/avatar";

/** Notifications for one person, newest first (the inbox, the "for you" panel). */
export function NotificationList({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
      {children}
    </ul>
  );
}

export type NotificationItemProps = {
  /** Who did it: shown in bold first, and as the avatar. */
  actor: string;
  /** What they did, after the actor's name: "commented on PF-142". */
  action: ReactNode;
  /** A quote, such as the start of the comment. */
  excerpt?: string | null;
  /** When, usually relative ("12 min ago"). */
  time: string;
  /** The full time, as a tooltip on the relative one. */
  timeTitle?: string;
  /** Not seen yet: a dot, and the text in full strength. */
  unread?: boolean;
  /** Read out for unread items ("Unread"), as the dot is not. */
  unreadLabel?: string;
  /** Opens what it is about (the task). */
  onOpen?: () => void;
  /** Controls at the end, such as "mark as read". */
  actions?: ReactNode;
};

export function NotificationItem({
  actor,
  action,
  excerpt,
  time,
  timeTitle,
  unread = false,
  unreadLabel,
  onOpen,
  actions,
}: NotificationItemProps) {
  const body = (
    <>
      <span className="block text-sm leading-normal max-md:text-base">
        {unread && unreadLabel && <span className="sr-only">{unreadLabel}: </span>}
        <strong className="font-semibold text-fg">{actor}</strong>{" "}
        <span className={unread ? "text-fg-muted" : "text-fg-subtle"}>{action}</span>
      </span>
      {excerpt && (
        <span className="mt-1 line-clamp-2 block rounded-md bg-bg px-2 py-1.5 text-sm text-fg-muted">{excerpt}</span>
      )}
      <span title={timeTitle} className="mt-0.5 block text-xs text-fg-subtle tabular-nums">
        {time}
      </span>
    </>
  );
  return (
    <li className="flex min-w-0 items-start gap-2.5 border-t border-line-soft py-2.5 first:border-t-0 max-md:py-3">
      <Avatar name={actor} />
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 rounded-md text-start outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}
      {(unread || actions) && (
        // Phones: the actions get 44px tap areas.
        <div className="flex shrink-0 items-center gap-1.5 pt-1 max-md:-my-2 max-md:gap-0 max-md:pt-0 max-md:[&_button]:size-tap">
          {actions}
          {unread && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-focus" />}
        </div>
      )}
    </li>
  );
}
