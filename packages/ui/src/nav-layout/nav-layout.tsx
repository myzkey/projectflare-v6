import type { ReactNode } from "react";

export type NavLayoutProps = {
  nav: ReactNode;
  children: ReactNode;
};

export function NavLayout({ nav, children }: NavLayoutProps) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="min-w-0">{nav}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
