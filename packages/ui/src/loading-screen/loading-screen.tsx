import { Mascot } from "../mascot/mascot";

/**
 * The whole screen while the app starts: the mascot floating, and what is loading. Both fade in only after a moment
 * (animate-loading-in), so a quick start shows the empty page and then the app, not a mascot that flashes past.
 */
export function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="grid min-h-screen place-content-center justify-items-center bg-bg text-fg-subtle">
      <div className="grid animate-loading-in justify-items-center gap-4">
        <Mascot size="lg" motion={true} />
        <span className="text-base text-fg-subtle">{label}</span>
      </div>
    </main>
  );
}
