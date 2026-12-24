import type { DragProps } from "../arrange/arrange";
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Avatar } from "../avatar/avatar";
import { cn } from "../lib/cn";

export type AppShellProps = {
  brand: ReactNode;
  /** An icon button beside the brand, such as the notifications bell. */
  brandAction?: ReactNode;
  /** A bar across the top of the page, beside the sidebar (e.g. a project's title and tabs). On phones, the top bar. */
  header?: ReactNode;
  /** Above the navigation: what the navigation is about, such as a <SearchButton>. */
  switcher?: ReactNode;
  nav: ReactNode;
  /** Extra sidebar content under the navigation, such as <NavSection>. */
  sections?: ReactNode;
  footer?: ReactNode;
  /** Phones: the main destinations as a tab bar at the bottom, made of <BottomNavItem>. */
  bottomNav?: ReactNode;
  /** The accessible name of the bottom tab bar. */
  bottomNavLabel?: string;
  /** Large screens: names of the button that shrinks the sidebar to icons and widens it again. */
  collapseLabel?: string;
  expandLabel?: string;
  children: ReactNode;
};

/**
 * The frame of the app (docs/design.md, "Responsive"):
 * - phones (below md): no sidebar; the page's own header is the top bar, and `bottomNav` is a tab bar at the bottom;
 * - tablets (md–lg): the sidebar as a 64px rail of icons, with their names as tooltips;
 * - desktop (lg): the sidebar, which can be shrunk to the same icons.
 */
export function AppShell({
  brand,
  brandAction,
  header,
  switcher,
  nav,
  sections,
  footer,
  bottomNav,
  bottomNavLabel,
  collapseLabel,
  expandLabel,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(collapsedKey, collapsed ? "0" : "1");
    } catch {
      // Storage may be unavailable (private mode); the choice then lasts for this visit only.
    }
  };

  return (
    <div
      data-sidebar={collapsed ? "collapsed" : "expanded"}
      // --sidebar is the sidebar's width; bars fixed beside it (BottomBar) start after it.
      className="group/shell min-h-screen md:grid md:grid-cols-[var(--sidebar)_minmax(0,1fr)] md:[--sidebar:var(--spacing-rail)] lg:[--sidebar:15.5rem] lg:data-[sidebar=collapsed]:[--sidebar:4rem]"
    >
      <aside
        className={cn(
          "hidden flex-col gap-4 border-e border-line bg-sidebar px-2.5 pt-3 pb-3.5",
          "md:sticky md:top-0 md:z-30 md:flex md:h-screen",
          "lg:group-data-[sidebar=collapsed]/shell:px-2",
        )}
      >
        <div className="flex items-center gap-1 ps-1.5 md:max-lg:flex-col md:max-lg:ps-0 lg:group-data-[sidebar=collapsed]/shell:flex-col lg:group-data-[sidebar=collapsed]/shell:ps-0">
          <div className="min-w-0 flex-1 md:max-lg:flex-none">{brand}</div>
          {brandAction}
          {collapseLabel && expandLabel && (
            <button
              type="button"
              aria-label={collapsed ? expandLabel : collapseLabel}
              title={collapsed ? expandLabel : collapseLabel}
              aria-expanded={!collapsed}
              className="hidden size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition hover:bg-todo-bg hover:text-fg lg:inline-flex [&_svg]:size-4"
              onClick={toggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          )}
        </div>
        {switcher}
        {nav}
        {sections && <div className="flex min-h-0 flex-1 flex-col">{sections}</div>}
        {footer && <div className="mt-auto grid min-w-0 shrink-0 gap-px">{footer}</div>}
      </aside>

      {/* Clips sideways what reaches past the content area (e.g. the background of a page's bottom bar). */}
      <div className="flex min-w-0 flex-col md:overflow-x-clip">
        {header && <div className="border-b border-line bg-surface px-1.5 sm:px-4 md:px-6">{header}</div>}
        <main
          // What changes from page to page: it alone moves when a page gives way to another (styles.css). It spans
          // the content area, so a band drawn out to its edges (a toolbar's) moves whole; the page inside keeps to
          // its maximum width.
          data-page-content=""
          className={cn(
            "w-full min-w-0 px-4 py-5 sm:px-6",
            // Clears the tab bar and the phone's home indicator.
            bottomNav && "pb-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+1.5rem)] md:pb-6",
          )}
        >
          <div className="mx-auto w-full max-w-[1392px] min-w-0">{children}</div>
        </main>
      </div>

      {bottomNav && (
        <nav
          aria-label={bottomNavLabel}
          className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          {bottomNav}
        </nav>
      )}
    </div>
  );
}

/** A tab of the bottom bar on phones: an icon over an 11px label, with an optional count such as unread items. */
export function BottomNavItem(props: {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick(): void;
  /** A red count on the icon, e.g. unread notifications. */
  badge?: number;
  /** What the count is, read out after the label ("3 unread"). */
  badgeLabel?: string;
}) {
  const badged = props.badge !== undefined && props.badge > 0;
  return (
    <button
      type="button"
      aria-label={badged && props.badgeLabel ? `${props.label} (${props.badgeLabel})` : undefined}
      aria-current={props.active ? "page" : undefined}
      className={cn(
        "relative flex h-tabbar min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-medium text-fg-subtle transition [&_svg]:size-[22px]",
        props.active && "text-fg",
      )}
      onClick={props.onClick}
    >
      {props.icon}
      <span className="max-w-full truncate px-1">{props.label}</span>
      {badged && <CountBadge count={props.badge ?? 0} placement="tab" />}
    </button>
  );
}

/**
 * The notifications bell at the end of a page's header, with the unread count over it. Not on phones, whose tab bar
 * has the same bell.
 */
export function NotificationButton(props: {
  icon: ReactNode;
  label: string;
  /** Unread notifications; nothing is shown for 0. */
  count: number;
  /** What the count is, read out after the label ("3 unread"). */
  countLabel?: string;
  active?: boolean;
  onClick(): void;
}) {
  const badged = props.count > 0;
  const name = badged && props.countLabel ? `${props.label} (${props.countLabel})` : props.label;
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-current={props.active ? "page" : undefined}
      onClick={props.onClick}
      className={cn(
        "relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-hover hover:text-fg focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none max-md:hidden [&_svg]:size-[18px]",
        props.active && "bg-hover text-fg",
      )}
    >
      {props.icon}
      {badged && <CountBadge count={props.count} placement="button" />}
    </button>
  );
}

/** A small red count over an icon. Hidden from screen readers, which read the count with the label. */
function CountBadge({ count, placement }: { count: number; placement: "tab" | "rail" | "button" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white tabular-nums",
        placement === "tab"
          ? "start-[calc(50%+6px)] top-1.5"
          : placement === "button"
            ? "-end-1 -top-1"
            : "start-6 top-1 hidden md:max-lg:grid lg:group-data-[sidebar=collapsed]/shell:grid",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * The app's mark and name, with the organization under it. With `onClick` it is a button that goes home (e.g. to the
 * person's own tasks), as a logo usually does; `label` names where it goes.
 */
export function Brand({
  name,
  tagline,
  onClick,
  label,
}: {
  name: string;
  tagline?: string;
  onClick?(): void;
  label?: string;
}) {
  const content = (
    <>
      {/* An ink tile with a small flame: the one place, with focus and today, where orange shows. */}
      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-ink md:max-lg:size-8">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3c1.5 3.2 5.5 5.4 5.5 10a5.5 5.5 0 0 1-11 0c0-2.4 1.2-3.7 2.3-4.8.3 1.6 1 2.6 2.2 3.1C10.6 8.5 11.2 5.6 12 3z"
            fill="var(--color-focus)"
          />
        </svg>
      </span>
      <div className="min-w-0 md:max-lg:hidden lg:group-data-[sidebar=collapsed]/shell:hidden">
        <strong className="block truncate text-base leading-tight font-semibold text-fg">{name}</strong>
        {tagline && <small className="block truncate text-xs leading-snug text-fg-subtle">{tagline}</small>}
      </div>
    </>
  );
  if (!onClick) return <div className="flex min-w-0 items-center gap-2.5">{content}</div>;
  return (
    <button
      type="button"
      title={label}
      aria-label={label ? `${label}: ${name}${tagline ? ` ${tagline}` : ""}` : undefined}
      onClick={onClick}
      className="-m-1 flex min-w-0 cursor-pointer items-center gap-2.5 rounded-md p-1 text-start transition hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none"
    >
      {content}
    </button>
  );
}

/** The search box of the sidebar: a button that opens the command palette, with its shortcut. */
export function SearchButton(props: { label: string; shortcut?: string; onClick(): void }) {
  return (
    <button
      type="button"
      title={props.label}
      className={cn(
        "flex h-8 w-full min-w-0 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-control bg-surface ps-2.5 pe-2 text-base text-fg-subtle transition hover:border-line-strong [&_svg]:size-[15px] [&_svg]:shrink-0",
        "md:max-lg:size-tap md:max-lg:justify-center md:max-lg:border-transparent md:max-lg:bg-transparent md:max-lg:px-0 md:max-lg:text-fg-muted md:max-lg:hover:bg-todo-bg md:max-lg:[&_svg]:size-5",
        "lg:group-data-[sidebar=collapsed]/shell:justify-center lg:group-data-[sidebar=collapsed]/shell:px-0",
      )}
      onClick={props.onClick}
    >
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <span className="flex-1 truncate text-start md:max-lg:sr-only lg:group-data-[sidebar=collapsed]/shell:sr-only">
        {props.label}
      </span>
      {props.shortcut && (
        <kbd className="rounded-sm border border-b-2 border-line bg-surface px-1.5 font-sans text-xs font-medium text-fg-muted md:max-lg:hidden lg:group-data-[sidebar=collapsed]/shell:hidden">
          {props.shortcut}
        </kbd>
      )}
    </button>
  );
}

/**
 * The page inside the shell. Give it a different `pageKey` for each page: a new page fades in. Only opacity moves, so
 * fixed panels inside it (drawers, sheets) stay where they belong while it runs.
 */
export function PageTransition({ pageKey, children }: { pageKey: string; children: ReactNode }) {
  return (
    <div key={pageKey} className="animate-page-in">
      {children}
    </div>
  );
}

export function NavMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="grid gap-px md:max-lg:gap-1">
      {children}
    </nav>
  );
}

export function NavItem(props: {
  label: string;
  active: boolean;
  onClick(): void;
  icon?: ReactNode;
  /** A colour square in place of an icon, e.g. a project's colour. In the rail it becomes a tile with the initial. */
  swatch?: string;
  /** With `swatch`: an emoji shown in place of the square (and of the initial in the rail), e.g. a project's icon. */
  swatchIcon?: string | null;
  /** A number at the end, such as open tasks or unread notifications. */
  count?: number;
  /** The count needs attention (unread notifications): in the rail it stays, as a red badge on the icon. */
  alert?: boolean;
  /** Lets the item be dragged to another place in its list (see useDragReorder). */
  drag?: DragProps;
  /** The dragged item would land here. */
  dropTarget?: boolean;
  /** Moves the item one place up or down, with Alt+↑ and Alt+↓. */
  onMove?(delta: -1 | 1): void;
}) {
  const initial = [...props.label.trim()][0]?.toUpperCase();
  const onMove = props.onMove;
  return (
    <button
      type="button"
      aria-current={props.active ? "page" : undefined}
      aria-keyshortcuts={onMove ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
      title={props.label}
      {...props.drag}
      onKeyDown={
        onMove
          ? (event) => {
              if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
              event.preventDefault();
              onMove(event.key === "ArrowUp" ? -1 : 1);
              // The item is re-rendered in its new place: keep the focus on it.
              const target = event.currentTarget;
              requestAnimationFrame(() => target.focus());
            }
          : undefined
      }
      className={cn(
        props.dropTarget && "shadow-[inset_0_2px_0_var(--color-fg)]",
        "relative flex h-8 min-w-0 shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-base whitespace-nowrap text-fg-muted transition hover:bg-todo-bg hover:text-fg [&_svg]:size-4 [&_svg]:shrink-0",
        "md:max-lg:size-tap md:max-lg:justify-center md:max-lg:px-0 md:max-lg:[&_svg]:size-5",
        "lg:group-data-[sidebar=collapsed]/shell:justify-center lg:group-data-[sidebar=collapsed]/shell:px-0",
        props.active && "bg-muted font-medium text-fg hover:bg-muted",
      )}
      onClick={props.onClick}
    >
      {props.swatch ? (
        <>
          {props.swatchIcon ? (
            <span aria-hidden className="w-4 shrink-0 text-center text-[14px] leading-none md:max-lg:hidden">
              {props.swatchIcon}
            </span>
          ) : (
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-[3px] md:max-lg:hidden"
              style={{ background: props.swatch }}
            />
          )}
          <span
            aria-hidden
            className="hidden size-[22px] shrink-0 place-items-center rounded-md text-xs font-semibold text-white md:max-lg:grid"
            style={{
              background: props.swatchIcon ? `color-mix(in oklab, ${props.swatch} 18%, white)` : props.swatch,
            }}
          >
            {props.swatchIcon ?? initial}
          </span>
        </>
      ) : (
        props.icon
      )}
      {/* Kept for screen readers when the sidebar shows icons only. */}
      <span className="flex-1 truncate text-start md:max-lg:sr-only lg:group-data-[sidebar=collapsed]/shell:sr-only">
        {props.label}
      </span>
      {props.count !== undefined && props.count > 0 && (
        <>
          <span
            className={cn(
              "text-xs font-semibold text-fg-subtle tabular-nums md:max-lg:hidden lg:group-data-[sidebar=collapsed]/shell:hidden",
            )}
          >
            {props.count}
          </span>
          {props.alert && <CountBadge count={props.count} placement="rail" />}
        </>
      )}
    </button>
  );
}

/**
 * The signed-in person at the foot of the sidebar. With onClick it opens their own settings;
 * in the rail and the collapsed sidebar only the avatar shows.
 */
export function UserCard(props: {
  caption: string;
  name?: string;
  detail?: string;
  label?: string;
  active?: boolean;
  onClick?(): void;
}) {
  const body = (
    <>
      <Avatar name={props.name || props.detail || "?"} size="sm" />
      <span className="grid min-w-0 md:max-lg:sr-only lg:group-data-[sidebar=collapsed]/shell:sr-only">
        <span className="sr-only">{props.caption}</span>
        <strong className="truncate text-sm font-medium">{props.name}</strong>
        <span className="truncate text-xs text-fg-subtle">{props.detail}</span>
      </span>
    </>
  );
  const className = cn(
    "mt-1.5 flex w-full min-w-0 items-center gap-2.5 rounded-md border-t border-line px-2.5 pt-2.5 pb-1 text-start",
    "md:max-lg:min-h-tap md:max-lg:justify-center md:max-lg:px-0 md:max-lg:pb-0",
    "lg:group-data-[sidebar=collapsed]/shell:justify-center lg:group-data-[sidebar=collapsed]/shell:px-0",
  );
  if (!props.onClick) return <section className={className}>{body}</section>;
  return (
    <button
      type="button"
      title={props.label}
      aria-label={props.label}
      aria-current={props.active ? "page" : undefined}
      className={cn(className, "cursor-pointer transition hover:bg-todo-bg", props.active && "bg-muted")}
      onClick={props.onClick}
    >
      {body}
    </button>
  );
}

/** The signed-in person's avatar as a 44px button, e.g. at the start of the phone top bar to open the account. */
export function AvatarButton(props: { name: string; label: string; expanded?: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-haspopup="dialog"
      aria-expanded={props.expanded}
      className="inline-grid size-tap shrink-0 cursor-pointer place-items-center rounded-lg transition hover:bg-todo-bg"
      onClick={props.onClick}
    >
      <Avatar name={props.name} />
    </button>
  );
}

/** A titled group of navigation items in the sidebar. In the rail, a thin line stands for the title. */
/**
 * An item that holds others, e.g. a project and its pages. The chevron before it opens and closes the list without
 * following the item. The tablet rail and the collapsed sidebar show the item alone.
 */
export function NavGroup(props: {
  /** The item itself (a <NavItem>). */
  item: ReactNode;
  /** Names the list of sub-items, e.g. "Cloudflare Native MVP pages". */
  label: string;
  expanded: boolean;
  /** The chevron's accessible name and tooltip, e.g. "Show the pages of Cloudflare Native MVP". */
  toggleLabel: string;
  onToggle(): void;
  children: ReactNode;
}) {
  const wideOnly = "md:max-lg:hidden lg:group-data-[sidebar=collapsed]/shell:hidden";
  return (
    <div className="grid min-w-0 gap-px">
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          aria-expanded={props.expanded}
          aria-label={props.toggleLabel}
          title={props.toggleLabel}
          className={cn(
            "-me-1 inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-fg-subtle transition hover:bg-todo-bg hover:text-fg [&_svg]:size-3.5",
            wideOnly,
          )}
          onClick={props.onToggle}
        >
          <ChevronRight
            aria-hidden
            className={cn("transition-transform", props.expanded ? "rotate-90" : "rtl:-scale-x-100")}
          />
        </button>
        <div className="grid min-w-0 flex-1">{props.item}</div>
      </div>
      {props.expanded && (
        <fieldset
          aria-label={props.label}
          className={cn("m-0 grid min-w-0 animate-reveal gap-px border-0 p-0 ps-5", wideOnly)}
        >
          {props.children}
        </fieldset>
      )}
    </div>
  );
}

export function NavSection(props: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-0.5">
      <header className="flex h-6 items-center justify-between ps-2.5 pe-1 md:max-lg:hidden lg:group-data-[sidebar=collapsed]/shell:hidden">
        <h2 className="text-xs font-semibold tracking-[0.02em] text-fg-subtle">{props.title}</h2>
        {props.action}
      </header>
      <span aria-hidden className="mx-auto mb-1.5 hidden h-px w-7 bg-line md:max-lg:block" />
      <div className="-mx-1 grid content-start gap-px overflow-y-auto px-1 pb-1 md:max-lg:-mx-2.5 md:max-lg:gap-1 md:max-lg:px-2.5">
        {props.children}
      </div>
    </section>
  );
}

/** A small icon-only action for section headers. */
export function NavSectionAction(props: { label: string; icon: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition hover:bg-todo-bg hover:text-fg [&_svg]:size-3.5"
      onClick={props.onClick}
    >
      {props.icon}
    </button>
  );
}

const collapsedKey = "projectflare.sidebar-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(collapsedKey) === "1";
  } catch {
    return false;
  }
}
