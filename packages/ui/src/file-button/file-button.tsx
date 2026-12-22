import { type ReactNode, useRef, useState } from "react";
import { type ButtonVariant, buttonBaseClass, buttonVariantClass } from "../button/button";
import { cn } from "../lib/cn";

export type FileButtonProps = {
  /** Accessible name of the button and of the file field, also shown as a tooltip. */
  label: string;
  icon: ReactNode;
  /** e.g. "image/*,video/*". */
  accept?: string;
  multiple?: boolean;
  variant?: ButtonVariant;
  /** sm: 28px, for toolbars. */
  size?: "sm" | "md";
  /** Receives the picked files; the button is disabled until the returned promise settles. */
  onFiles(files: File[]): Promise<unknown> | void;
};

/** An icon button that opens the file picker. */
export function FileButton({
  label,
  icon,
  accept,
  multiple = true,
  variant = "secondary",
  size = "md",
  onFiles,
}: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-busy={busy || undefined}
        disabled={busy}
        className={cn(
          buttonBaseClass,
          buttonVariantClass[variant],
          size === "sm"
            ? "size-7 p-0 max-md:after:-inset-2 [&_svg]:size-4"
            : "size-8 p-0 max-md:after:-inset-1.5 [&_svg]:size-4",
          busy && "animate-pulse motion-reduce:animate-none",
        )}
        onClick={() => input.current?.click()}
      >
        {icon}
      </button>
      <input
        ref={input}
        type="file"
        tabIndex={-1}
        aria-label={label}
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={async (event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!files.length) return;
          setBusy(true);
          try {
            await onFiles(files);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
