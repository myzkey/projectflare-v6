import type { ReactNode } from "react";

const sizeClass = {
  /** Thumbnails and small tiles. */
  sm: "grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5",
  /** Number tiles: two by two on phones and tablets, in one row from lg. */
  stats: "grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]",
  /** Two panels side by side on wide screens, the second twice as wide. */
  split: "grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
  /** Full panels. */
  lg: "grid items-start gap-4 lg:grid-cols-2 lg:[&>:last-child:nth-child(odd)]:col-span-2 2xl:grid-cols-3 2xl:[&>:last-child:nth-child(odd)]:col-span-1",
} as const;

export type CardGridProps = {
  children: ReactNode;
  size?: keyof typeof sizeClass;
};

export function CardGrid({ children, size = "lg" }: CardGridProps) {
  return <div className={sizeClass[size]}>{children}</div>;
}
