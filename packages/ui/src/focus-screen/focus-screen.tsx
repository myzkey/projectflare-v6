import { type ReactNode, useId } from "react";

/** A page with one centered card and no navigation, e.g. accepting an invitation or waiting for one. */
export function FocusScreen({ brand, title, children }: { brand?: ReactNode; title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <section
        aria-labelledby={titleId}
        className="grid w-full max-w-[420px] gap-5 rounded-xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgb(28_28_26/0.06)] sm:p-8"
      >
        {brand}
        <h1 id={titleId} className="text-xl font-semibold text-fg">
          {title}
        </h1>
        <div className="grid gap-4 text-base text-fg-muted">{children}</div>
      </section>
    </main>
  );
}
