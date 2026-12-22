import { Loader2 } from "lucide-react";

export function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="grid min-h-screen place-content-center justify-items-center gap-3 bg-bg text-fg-subtle">
      <Loader2 aria-hidden="true" className="size-5 animate-spin text-focus motion-reduce:animate-none" />
      <span className="text-base text-fg-subtle">{label}</span>
    </main>
  );
}
