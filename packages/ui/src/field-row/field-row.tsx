import type { ReactNode } from "react";

const layoutClass = {
  /** Two equal columns from small screens up. */
  equal: "grid min-w-0 items-start grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2",
  /** A short leading field (e.g. a type picker) followed by a wide one. */
  "narrow-start": "grid min-w-0 items-start grid-cols-[7rem_minmax(0,1fr)] gap-2",
  /** A wide leading field followed by a shorter one. */
  "wide-start": "grid min-w-0 items-start grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
} as const;

export type FieldRowProps = {
  children: ReactNode;
  layout?: keyof typeof layoutClass;
};

export function FieldRow({ children, layout = "equal" }: FieldRowProps) {
  return <div className={layoutClass[layout]}>{children}</div>;
}
