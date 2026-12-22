import { ChevronDown, PanelLeft } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { cn } from "../lib/cn";
import { useScreenSize } from "../lib/use-media-query";
import { Sheet } from "../sheet/sheet";

export type DocumentLayoutProps = {
  /** The list of documents, at the start (e.g. a <TreeNav>). */
  nav: ReactNode;
  /** Beside the document at the end on wide screens, e.g. its outline. Hidden below xl. */
  aside?: ReactNode;
  /** The document itself, or its editor. */
  children: ReactNode;
  /** Pads the document column, for content without its own padding such as an empty state. */
  padded?: boolean;
  /**
   * Phones and tablets: the name of the button that opens the list of documents (e.g. "Pages"). Without it the
   * list stacks above the document there.
   */
  navLabel?: string;
  /** Beside that button, where the open document is (e.g. "Design / URLs"). */
  trail?: string;
  /** Tablets: the name of the button that shows the aside (e.g. "Outline"). */
  asideLabel?: string;
  /** Names the close buttons of the list of documents. */
  closeLabel?: string;
  /** Identifies the open document (e.g. its id and mode): the list of documents closes when it changes. */
  navKey?: string;
};

/** Phones: the aside (an outline) that <DocumentPanel> shows as a box above the text. */
const InlineAside = createContext<{ aside: ReactNode; label: string } | null>(null);

/** The aside to show in the document's own flow on phones, if any. */
export function useInlineAside() {
  return useContext(InlineAside);
}

/** Whether a <DocumentOutline> is drawn in a box or bar rather than in the side column. */
export const OutlineInline = createContext(false);

const bleedClass = "-mx-4 -mt-5 lg:min-h-[calc(100dvh-6.75rem)] min-w-0 border-b border-line bg-surface sm:-mx-6";

/**
 * A white work area for documents that spans the page under its header: the list of documents, the document,
 * and an optional outline. Desktops show all three side by side (the outline from xl). Phones and tablets (with
 * `navLabel`) show a bar above the document: its button opens the list in a sheet (from the bottom on phones,
 * from the start edge on tablets); on tablets a second button shows the outline under the bar, on phones the
 * document shows it as a box above its text (see <DocumentPanel>).
 */
export function DocumentLayout({
  nav,
  aside,
  children,
  padded = false,
  navLabel,
  trail,
  asideLabel,
  closeLabel,
  navKey,
}: DocumentLayoutProps) {
  const size = useScreenSize();
  const [navOpen, setNavOpen] = useState(false);
  const [asideOpen, setAsideOpen] = useState(false);
  // Opening another document closes the list, as a page change would.
  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect
  useEffect(() => setNavOpen(false), [navKey]);

  if (size === "desktop" || !navLabel) {
    return (
      <div
        className={cn(
          bleedClass,
          "grid grid-cols-[minmax(0,1fr)]",
          "lg:grid-cols-[240px_minmax(0,1fr)]",
          aside && "xl:grid-cols-[240px_minmax(0,1fr)_200px]",
        )}
      >
        <div className="min-w-0 border-b border-line lg:border-e lg:border-b-0">{nav}</div>
        <div className={cn("min-w-0", padded && "p-6")}>{children}</div>
        {aside && <div className="hidden min-w-0 border-s border-line-soft xl:block">{aside}</div>}
      </div>
    );
  }

  const phone = size === "phone";
  const showAside = !phone && aside && asideLabel;
  return (
    <div className={bleedClass}>
      <div className="flex min-w-0 items-center gap-1 border-b border-line bg-surface px-2 py-1 md:px-4">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={navOpen}
          className="flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 text-start text-base text-fg-muted transition hover:bg-todo-bg hover:text-fg"
          onClick={() => setNavOpen(true)}
        >
          {phone ? (
            <>
              <PanelLeft aria-hidden className="size-4 shrink-0 rtl:-scale-x-100" />
              <span className="min-w-0 truncate">
                <span className="font-medium text-fg">{navLabel}</span>
                {trail && ` · ${trail}`}
              </span>
            </>
          ) : (
            <>
              <span className="shrink-0 font-medium text-fg">{navLabel}</span>
              <ChevronDown aria-hidden className="size-4 shrink-0" />
              {trail && <span className="ms-2 min-w-0 truncate">{trail}</span>}
            </>
          )}
        </button>
        {showAside && (
          <button
            type="button"
            aria-expanded={asideOpen}
            className="flex min-h-tap shrink-0 cursor-pointer items-center gap-1 rounded-md px-2.5 text-base font-medium whitespace-nowrap text-fg transition hover:bg-todo-bg"
            onClick={() => setAsideOpen(!asideOpen)}
          >
            {asideLabel}
            <ChevronDown
              aria-hidden
              className={cn("size-4 shrink-0 transition-transform", asideOpen && "rotate-180")}
            />
          </button>
        )}
      </div>
      {showAside && asideOpen && (
        <div className="border-b border-line bg-subtle px-2 md:px-4">
          <OutlineInline.Provider value={true}>{aside}</OutlineInline.Provider>
        </div>
      )}
      <InlineAside.Provider value={phone && aside && asideLabel ? { aside, label: asideLabel } : null}>
        <div className={cn("min-w-0", padded && "p-4 md:p-6")}>{children}</div>
      </InlineAside.Provider>
      <Sheet
        open={navOpen}
        onClose={() => setNavOpen(false)}
        title={navLabel}
        closeLabel={closeLabel ?? navLabel}
        variant={phone ? "bottom" : "start"}
      >
        {nav}
      </Sheet>
    </div>
  );
}
