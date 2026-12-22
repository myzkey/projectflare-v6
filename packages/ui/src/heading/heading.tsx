import type { ReactNode } from "react";

const levelClass = {
  1: "text-xl font-semibold text-balance text-fg sm:text-2xl",
  2: "text-base font-semibold text-fg",
  3: "text-md font-semibold text-fg",
} as const;

export type HeadingProps = {
  children: ReactNode;
  level?: 1 | 2 | 3;
  /** Look of another level, when the document outline and the visual size differ. */
  size?: 1 | 2 | 3;
  id?: string;
};

export function Heading({ children, level = 2, size, id }: HeadingProps) {
  const Tag = `h${level}` as const;
  return (
    <Tag id={id} className={levelClass[size ?? level]}>
      {children}
    </Tag>
  );
}
