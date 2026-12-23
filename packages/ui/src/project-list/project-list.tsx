import { ArrowDown, ArrowUp, Check, ChevronRight } from "lucide-react";
import { type ReactNode, useId } from "react";
import { IconButton } from "../icon-button/icon-button";
import { cn } from "../lib/cn";

/** A list of projects with a heading and how many there are, and an action at its end. On phones it runs to the edges of the page. */
export function ProjectList(props: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="-mx-4 min-w-0 overflow-hidden border-y border-line bg-surface sm:-mx-6 md:mx-0 md:rounded-[10px] md:border"
    >
      <div className="flex min-h-tap items-center gap-2 border-b border-line-soft bg-bg ps-4 pe-2 md:min-h-10">
        <h2 id={titleId} className="flex min-w-0 flex-1 items-center gap-2 text-base font-semibold">
          {props.title}
          {props.count !== undefined && <span className="font-medium text-fg-subtle tabular-nums">{props.count}</span>}
        </h2>
        {props.action}
      </div>
      <ul className="grid grid-cols-[minmax(0,1fr)]">{props.children}</ul>
    </section>
  );
}

/** A project's coloured tile with its initial. */
/** The project's emoji on a tint of its colour, or the first letter of its name on its colour. */
function ProjectTile({ name, color, icon }: { name: string; color: string; icon?: string | null }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg font-semibold text-white",
        icon ? "text-[17px] leading-none" : "text-md",
      )}
      style={{ background: icon ? `color-mix(in oklab, ${color} 16%, white)` : color }}
    >
      {icon || [...name.trim()][0]?.toUpperCase()}
    </span>
  );
}

/**
 * One project: its colour tile, name and a line of figures (open tasks), with its state at the end (a <Badge>),
 * or a check when it is the current one. With `arrange`, arrows at the end move it up and down the list.
 */
export function ProjectRow(props: {
  name: string;
  color: string;
  /** The project's emoji, shown in its tile in place of its initial. */
  icon?: string | null;
  meta?: ReactNode;
  status?: ReactNode;
  current?: boolean;
  arrange?: { first: boolean; last: boolean; upLabel: string; downLabel: string; onMove(delta: -1 | 1): void };
  onClick(): void;
}) {
  const arrange = props.arrange;
  return (
    <li className="flex min-w-0 items-center border-b border-line-soft last:border-b-0">
      <button
        type="button"
        aria-current={props.current ? "page" : undefined}
        className="flex min-h-16 w-full min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2.5 text-start transition hover:bg-hover"
        onClick={props.onClick}
      >
        <ProjectTile name={props.name} color={props.color} icon={props.icon} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-md font-medium text-fg">{props.name}</span>
          {props.meta && <span className="truncate text-sm text-fg-subtle tabular-nums">{props.meta}</span>}
        </span>
        {!arrange && props.status}
        {props.current && <Check aria-hidden size={18} className="shrink-0 text-fg" />}
      </button>
      {arrange && (
        <span className="flex shrink-0 items-center gap-1 pe-3">
          <IconButton
            variant="ghost"
            label={`${arrange.upLabel}: ${props.name}`}
            icon={<ArrowUp />}
            disabled={arrange.first}
            onClick={() => arrange.onMove(-1)}
          />
          <IconButton
            variant="ghost"
            label={`${arrange.downLabel}: ${props.name}`}
            icon={<ArrowDown />}
            disabled={arrange.last}
            onClick={() => arrange.onMove(1)}
          />
        </span>
      )}
    </li>
  );
}

/** A row with an icon that does something, e.g. "New project" under the list, or an entry in a sheet. */
export function ActionRow(props: { icon: ReactNode; label: string; active?: boolean; onClick(): void }) {
  return (
    <li className="border-b border-line-soft last:border-b-0">
      <button
        type="button"
        aria-current={props.active ? "page" : undefined}
        className={cn(
          "flex min-h-13 w-full min-w-0 cursor-pointer items-center gap-3 px-4 text-start text-md text-fg-muted transition hover:bg-hover hover:text-fg [&_svg]:size-[18px] [&_svg]:shrink-0",
          props.active && "font-medium text-fg",
        )}
        onClick={props.onClick}
      >
        {props.icon}
        <span className="min-w-0 flex-1 truncate">{props.label}</span>
      </button>
    </li>
  );
}

/** A plain list of <ActionRow> or <ProjectRow>, e.g. in a sheet. */
export function ActionList(props: { label?: string; children: ReactNode }) {
  return (
    <ul aria-label={props.label} className="-mx-4 grid grid-cols-[minmax(0,1fr)]">
      {props.children}
    </ul>
  );
}

/** A card that leads to another page: an icon tile, a title and a line about it, and a chevron. */
export function LinkCard(props: { icon: ReactNode; title: string; description?: string; onClick(): void }) {
  return (
    <button
      type="button"
      className="flex min-h-16 w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-start transition hover:border-line-strong"
      onClick={props.onClick}
    >
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-subtle text-fg [&_svg]:size-5">
        {props.icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-md font-semibold text-fg">{props.title}</span>
        {props.description && <span className="truncate text-sm text-fg-subtle">{props.description}</span>}
      </span>
      <ChevronRight aria-hidden size={18} className="shrink-0 text-fg-subtle rtl:-scale-x-100" />
    </button>
  );
}
