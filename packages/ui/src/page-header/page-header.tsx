import { ChevronDown, ChevronLeft, LayoutGrid } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "../lib/cn";
import { Sheet } from "../sheet/sheet";

export type PageHeaderProps = {
  title: string;
  /** Shown before the title, e.g. an <Avatar>. */
  leading?: ReactNode;
  /** Phones only: a button before the title, such as the account's <AvatarButton>. */
  start?: ReactNode;
  /** A short line above the title, such as today's date. */
  eyebrow?: ReactNode;
  /** A line under the title saying what the page shows. */
  description?: ReactNode;
  actions?: ReactNode;
};

/**
 * The title of a page outside a project (my tasks, settings…): 24px, with its actions at the end.
 * On phones it is the top bar: 20px, after the `start` button, with the actions on the same line.
 */
export function PageHeader({ title, leading, start, eyebrow, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-4 flex items-center gap-2 max-md:-mt-2 md:mb-5 md:flex-wrap md:items-end md:gap-4">
      {start && <div className="-ms-2.5 shrink-0 md:hidden">{start}</div>}
      <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-[1_1_320px]">
        {leading && <span className="contents max-md:hidden">{leading}</span>}
        <div className="grid min-w-0">
          {eyebrow && <div className="text-sm text-fg-subtle tabular-nums max-md:order-last">{eyebrow}</div>}
          <h1 className="truncate text-xl font-semibold tracking-[-0.01em] md:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-base text-fg-muted max-md:hidden">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 md:flex-wrap">{actions}</div>}
    </header>
  );
}

/** One page of a project, for <ProjectHeader>. */
export type HeaderTabItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  active: boolean;
  onClick(): void;
};

/** Tablets show this many tabs; the rest are in the "more" menu. */
const tabletTabs = 5;

export type ProjectHeaderProps = {
  title: string;
  /** The project's colour. */
  color?: string;
  /** The project's emoji, in its colour's tile. */
  icon?: string | null;
  /** From tablets up, before the title in place of a colour, e.g. an organization's <Avatar>. */
  leading?: ReactNode;
  /** Phones only: a button before the title, such as the account's <AvatarButton>. */
  start?: ReactNode;
  /** Beside the title, e.g. a state <Badge>. Not shown on phones. */
  badge?: ReactNode;
  actions?: ReactNode;
  /** The project's pages. */
  tabs?: HeaderTabItem[];
  tabsLabel?: string;
  /** Tablets: the menu with the tabs that do not fit ("More"). */
  moreTabsLabel?: string;
  /** Phones: the button and sheet with every tab ("All pages"). */
  allTabsLabel?: string;
  closeLabel?: string;
  /** Phones: a back button before the title, e.g. to the list of projects. */
  back?: { label: string; onClick(): void };
  /** Phones: the title (with ▾) becomes a button, e.g. to switch to another project. */
  switcher?: { label: string; onClick(): void };
};

/**
 * The bar across the top of every page in the app. A project's has its colour, name and state, actions at the end,
 * and its pages as tabs underneath; a page outside the projects (my tasks, settings…) has only its title and actions
 * (docs/design.md, "Responsive"):
 * - phones: the top bar, with a back button and the name as a switcher; the tabs scroll sideways, faded at the end,
 *   and an "all" button opens them as a grid in a sheet;
 * - tablets: the first five tabs and a "more" menu;
 * - wide screens: all the tabs while the sidebar is collapsed; none while it is open, as it lists the pages;
 * - desktop: every tab.
 */
export function ProjectHeader(props: ProjectHeaderProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  // Stable, as the sheet keeps the focus while its onClose stays the same.
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const tabs = props.tabs ?? [];
  const overflow = tabs.slice(tabletTabs);
  return (
    <header>
      <div className="flex min-h-[52px] items-center gap-1 pt-1 md:min-h-0 md:flex-wrap md:gap-3 md:pt-3.5 md:pb-1.5">
        {props.back && (
          <button
            type="button"
            aria-label={props.back.label}
            className="inline-flex size-tap shrink-0 cursor-pointer items-center justify-center rounded-lg text-fg-muted transition hover:bg-todo-bg hover:text-fg md:hidden rtl:[&_svg]:-scale-x-100"
            onClick={props.back.onClick}
          >
            <ChevronLeft size={22} />
          </button>
        )}
        {props.start && <div className="-ms-1 shrink-0 md:hidden">{props.start}</div>}
        {/* Phones: one tappable area over the colour, the name and the ▾. From md up its children join the row. */}
        <div className="relative flex min-h-tap min-w-0 flex-1 items-center gap-2 px-1 md:contents">
          {props.color && (
            <>
              {props.icon ? (
                <span aria-hidden className="shrink-0 text-[15px] leading-none md:hidden">
                  {props.icon}
                </span>
              ) : (
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-[3px] md:hidden"
                  style={{ background: props.color }}
                />
              )}
              <span
                aria-hidden
                className="hidden size-7 shrink-0 place-items-center rounded-[7px] md:grid"
                style={{ background: `color-mix(in oklab, ${props.color} 14%, white)` }}
              >
                {props.icon ? (
                  <span className="text-[16px] leading-none">{props.icon}</span>
                ) : (
                  <span className="size-2.5 rounded-[3px]" style={{ background: props.color }} />
                )}
              </span>
            </>
          )}
          {props.leading && <span className="hidden md:contents">{props.leading}</span>}
          <h1 className="min-w-0 truncate text-lg font-semibold">{props.title}</h1>
          {props.switcher && (
            <button
              type="button"
              aria-label={props.switcher.label}
              aria-haspopup="dialog"
              className="inline-flex shrink-0 cursor-pointer items-center text-fg-subtle after:absolute after:inset-0 after:rounded-lg md:hidden"
              onClick={props.switcher.onClick}
            >
              <ChevronDown size={16} />
            </button>
          )}
        </div>
        {props.badge && <span className="hidden md:contents">{props.badge}</span>}
        {props.actions && (
          <div className="flex shrink-0 items-center gap-2 md:ms-auto md:flex-wrap">{props.actions}</div>
        )}
      </div>
      {/* Wide screens with the full sidebar list the project's pages there, so the tabs are left out. */}
      {tabs.length > 0 && (
        <div className="flex items-stretch max-md:-mx-1.5 lg:group-data-[sidebar=expanded]/shell:hidden">
          <div className="relative min-w-0 flex-1 after:pointer-events-none after:absolute after:inset-y-0 after:end-0 after:w-7 after:bg-linear-to-r after:from-transparent after:to-surface md:after:hidden rtl:after:bg-linear-to-l">
            <nav
              aria-label={props.tabsLabel}
              className="-mb-px flex gap-0.5 overflow-x-auto [scrollbar-width:none] max-md:gap-0 max-md:px-2 max-md:pe-7"
            >
              {tabs.map((tab, index) => (
                <HeaderTab
                  key={tab.id}
                  label={tab.label}
                  icon={tab.icon}
                  active={tab.active}
                  onClick={tab.onClick}
                  tabletHidden={index >= tabletTabs}
                />
              ))}
            </nav>
          </div>
          {overflow.length > 0 && props.moreTabsLabel && <MoreTabs label={props.moreTabsLabel} tabs={overflow} />}
          {props.allTabsLabel && (
            <button
              type="button"
              aria-label={props.allTabsLabel}
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              className="inline-flex size-tap shrink-0 cursor-pointer items-center justify-center border-s border-line-soft text-fg-muted md:hidden [&_svg]:size-[18px]"
              onClick={() => setSheetOpen(true)}
            >
              <LayoutGrid />
            </button>
          )}
        </div>
      )}
      {props.allTabsLabel && (
        <Sheet
          open={sheetOpen}
          onClose={closeSheet}
          title={props.allTabsLabel}
          closeLabel={props.closeLabel ?? props.allTabsLabel}
        >
          <nav aria-label={props.allTabsLabel} className="-mx-1 grid grid-cols-4 gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "flex min-h-[76px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-0.5 py-1.5 text-sm text-fg transition hover:bg-hover [&_svg]:size-[22px] [&_svg]:shrink-0",
                  tab.active && "bg-subtle font-medium shadow-[inset_0_0_0_1.5px_var(--color-ink)] hover:bg-subtle",
                )}
                onClick={() => {
                  setSheetOpen(false);
                  tab.onClick();
                }}
              >
                {tab.icon}
                <span className="max-w-full text-center leading-tight [overflow-wrap:anywhere]">{tab.label}</span>
              </button>
            ))}
          </nav>
        </Sheet>
      )}
    </header>
  );
}

/** One page of a project in its header. */
export function HeaderTab(props: {
  label: string;
  icon?: ReactNode;
  active: boolean;
  onClick(): void;
  /** Tablets: left out of the bar (it is in the "more" menu). */
  tabletHidden?: boolean;
}) {
  return (
    <button
      type="button"
      aria-current={props.active ? "page" : undefined}
      className={cn(
        "inline-flex h-10 min-w-tap shrink-0 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2.5 text-base whitespace-nowrap transition [&_svg]:size-[15px]",
        "max-lg:h-tap max-md:px-3 max-md:text-md max-md:[&_svg]:hidden",
        props.active ? "border-ink font-medium text-fg" : "border-transparent text-fg-subtle hover:text-fg",
        props.tabletHidden && "md:max-lg:hidden",
      )}
      onClick={props.onClick}
    >
      {props.icon}
      {props.label}
    </button>
  );
}

/** Tablets: "More ▾" after the first tabs, opening a menu with the others. */
function MoreTabs({ label, tabs }: { label: string; tabs: HeaderTabItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = tabs.find((tab) => tab.active);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    menuRef.current?.querySelector<HTMLElement>('[aria-current="page"], [role="menuitem"]')?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[(index + step + items.length) % items.length]?.focus();
  };

  return (
    // Escape and the arrow keys move within the menu.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={rootRef} className="relative hidden shrink-0 md:max-lg:flex" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={cn(
          "-mb-px inline-flex h-tap cursor-pointer items-center gap-1 border-b-2 px-2.5 text-base whitespace-nowrap transition",
          current ? "border-ink font-medium text-fg" : "border-transparent text-fg-subtle hover:text-fg",
        )}
        onClick={() => setOpen(!open)}
      >
        {label}
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute end-0 top-full z-40 mt-1 grid min-w-48 gap-px rounded-lg border border-line bg-surface p-1 shadow-panel"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="menuitem"
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "flex min-h-tap cursor-pointer items-center gap-2.5 rounded-md px-3 text-md whitespace-nowrap text-fg-muted transition hover:bg-todo-bg hover:text-fg [&_svg]:size-4 [&_svg]:shrink-0",
                tab.active && "bg-muted font-medium text-fg",
              )}
              onClick={() => {
                setOpen(false);
                tab.onClick();
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
