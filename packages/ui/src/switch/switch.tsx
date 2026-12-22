import { cn } from "../lib/cn";

export type SwitchProps = {
  /** Accessible name; shown next to the switch unless hideLabel is set. */
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
  hideLabel?: boolean;
};

/** An on/off toggle that takes effect at once, e.g. enabling a rule. */
export function Switch({ label, checked, onChange, disabled = false, hideLabel = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={hideLabel ? label : undefined}
      title={hideLabel ? label : undefined}
      disabled={disabled}
      className="inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-2 rounded-full text-base whitespace-nowrap text-fg disabled:cursor-not-allowed disabled:opacity-50"
      onClick={() => onChange(!checked)}
    >
      <span
        className={cn(
          "relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition",
          checked ? "bg-ink" : "bg-line-strong",
        )}
      >
        <span
          className={cn(
            "absolute size-3.5 rounded-full bg-white shadow-[0_1px_2px_rgb(28_28_26/0.2)] transition-[inset-inline-start] motion-reduce:transition-none",
            checked ? "start-4" : "start-0.5",
          )}
        />
      </span>
      {!hideLabel && label}
    </button>
  );
}
