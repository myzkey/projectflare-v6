import type { ReactNode } from "react";
import { Avatar } from "../avatar/avatar";

/** A list of people, such as the members of an organization or project. */
export function PersonList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="grid min-w-0 divide-y divide-line-soft overflow-clip rounded-lg border border-line bg-surface"
    >
      {children}
    </ul>
  );
}

export type PersonRowProps = {
  name: string;
  /** A second line, e.g. the email address. */
  detail?: string;
  /** Short labels after the name, e.g. <Badge>. */
  badges?: ReactNode;
  /** Controls at the end of the row, e.g. a role select and a remove button. */
  actions?: ReactNode;
  /** Makes the name a link-like button, e.g. to the person's own page. */
  onOpen?(): void;
};

export function PersonRow({ name, detail, badges, actions, onOpen }: PersonRowProps) {
  return (
    <li
      aria-label={name}
      className="flex min-h-12 min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:flex-nowrap"
    >
      <Avatar name={name} />
      <div className="grid min-w-0 flex-1 gap-px max-sm:min-w-36">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {onOpen ? (
            <button
              type="button"
              className="cursor-pointer truncate text-start text-base font-medium text-fg underline-offset-2 hover:underline"
              onClick={onOpen}
            >
              {name}
            </button>
          ) : (
            <strong className="truncate text-base font-medium text-fg">{name}</strong>
          )}
          {badges}
        </div>
        {detail && <span className="truncate text-sm text-fg-subtle">{detail}</span>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 max-sm:ms-11">{actions}</div>}
    </li>
  );
}
