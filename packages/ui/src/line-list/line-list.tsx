import type { ReactNode } from "react";

/** A short list of one-line rows, divided by thin lines, e.g. tasks due soon in a side panel. */
export function LineList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="m-0 grid list-none p-0">
      {children}
    </ul>
  );
}

/**
 * One row of a <LineList>: something before the title (e.g. a key), the title, and things after it. Rows are
 * 48px tall on phones, so they can be tapped.
 */
export function LineItem(props: {
  leading?: ReactNode;
  title: string;
  trailing?: ReactNode;
  onClick?(): void;
  /** The whole row read as one, e.g. "Sato: 7 open, 2 overdue" when the trailing figures have no labels. */
  label?: string;
}) {
  return (
    <li
      aria-label={props.label}
      className="flex h-10 min-w-0 items-center gap-2.5 border-t border-line-soft max-md:h-12"
    >
      {props.leading}
      {props.onClick ? (
        <button
          type="button"
          title={props.title}
          className="h-full min-w-0 flex-1 cursor-pointer truncate text-start text-fg hover:underline hover:underline-offset-2"
          onClick={props.onClick}
        >
          {props.title}
        </button>
      ) : (
        <span title={props.title} className="min-w-0 flex-1 truncate text-fg">
          {props.title}
        </span>
      )}
      {props.trailing}
    </li>
  );
}
