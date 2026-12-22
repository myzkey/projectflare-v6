import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const toneClass = {
  default: "border-line",
  selected: "border-ink ring-1 ring-ink",
  success: "border-[#cfe6d5] ring-1 ring-[#cfe6d5]",
} as const;

const densityClass = {
  compact: "gap-2 px-3 py-2.5 rounded-lg",
  regular: "gap-3 p-4 rounded-lg",
  /** A page's main block, e.g. a task's body: more room inside, less on phones. */
  roomy: "gap-5 p-6 rounded-[10px] max-md:p-4",
} as const;

export type CardProps = {
  children: ReactNode;
  tone?: keyof typeof toneClass;
  density?: keyof typeof densityClass;
};

export function Card({ children, tone = "default", density = "regular" }: CardProps) {
  return (
    <article
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] border bg-surface shadow-[0_1px_0_rgb(28_28_26/0.03)] transition",
        toneClass[tone],
        densityClass[density],
      )}
    >
      {children}
    </article>
  );
}

/** A clickable title inside a card. */
export function CardTitleButton({ children, onClick }: { children: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      className="cursor-pointer text-start font-medium text-fg underline-offset-2 hover:underline"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export type CardHeaderProps = {
  title: string;
  leading?: ReactNode;
  /** Make the title a button, e.g. to open the item. */
  onClick?(): void;
  /** A short identifier shown under the title, such as an ID and version. */
  subtitle?: string;
  trailing?: ReactNode;
};

export function CardHeader({ title, subtitle, trailing, leading, onClick }: CardHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-fg">
            {onClick ? (
              <button
                type="button"
                className="max-w-full cursor-pointer truncate text-start underline-offset-2 hover:underline"
                onClick={onClick}
              >
                {title}
              </button>
            ) : (
              title
            )}
          </h3>
          {subtitle && <small className="block truncate font-mono text-xs text-fg-subtle">{subtitle}</small>}
        </div>
      </div>
      {trailing}
    </header>
  );
}
