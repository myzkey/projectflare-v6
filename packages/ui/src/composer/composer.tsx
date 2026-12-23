import type { FormEvent, KeyboardEvent, ReactNode } from "react";

export type ComposerProps = {
  onSubmit(event: FormEvent<HTMLFormElement>): void;
  /** Before the box, e.g. the writer's avatar. */
  avatar?: ReactNode;
  /** Controls above the message, e.g. values to change together with it. */
  fields?: ReactNode;
  /** The message field. */
  children: ReactNode;
  /** Under the message, at the start: e.g. an attach button. */
  start?: ReactNode;
  /** Under the message, before `end`: e.g. the keyboard shortcut that sends. */
  hint?: ReactNode;
  /** Under the message, at the end: the send button. */
  end?: ReactNode;
  "aria-label"?: string;
  /**
   * stacked (default): the controls under the message. bar: one row, `start` before the message and `end` after
   * it, for a box along the bottom of the screen; the avatar and the hint are left out.
   */
  layout?: "stacked" | "bar";
};

/**
 * A message box, as used for comments. ⌘ Enter or Ctrl Enter submits it from anywhere inside. Phones leave out the
 * avatar and the shortcut hint, and give the text 16px and the buttons 44px.
 */
export function Composer({
  onSubmit,
  avatar,
  fields,
  start,
  hint,
  children,
  end,
  layout = "stacked",
  ...rest
}: ComposerProps) {
  const submitOnShortcut = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };
  if (layout === "bar") {
    return (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
      <form
        aria-label={rest["aria-label"]}
        // The buttons stay by the last line while the message grows.
        className="flex min-w-0 items-end gap-2 max-md:[&_button]:min-h-tap max-md:[&_button]:min-w-tap"
        onSubmit={onSubmit}
        onKeyDown={submitOnShortcut}
      >
        {start && <div className="flex shrink-0 items-center gap-1 pb-1">{start}</div>}
        <div className="min-w-0 flex-1 max-md:text-lg max-md:[&_[contenteditable]]:text-lg">
          {fields && <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2">{fields}</div>}
          {children}
        </div>
        {end && <div className="flex shrink-0 items-center gap-1 pb-1">{end}</div>}
      </form>
    );
  }
  return (
    // ⌘ Enter from any field inside submits; the form's own buttons stay the way to do it without a keyboard.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form
      aria-label={rest["aria-label"]}
      className="flex min-w-0 items-start gap-2.5"
      onSubmit={onSubmit}
      onKeyDown={submitOnShortcut}
    >
      {avatar && <span className="mt-1 shrink-0 max-md:hidden">{avatar}</span>}
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-2">
        {fields && <div className="flex min-w-0 flex-wrap items-center gap-2">{fields}</div>}
        <div className="min-w-0 max-md:text-lg max-md:[&_[contenteditable]]:text-lg">{children}</div>
        <div className="flex min-w-0 items-center gap-1 max-md:[&_button]:min-h-tap max-md:[&_button]:min-w-tap">
          {start}
          {hint && (
            <span className="ms-auto me-1.5 text-xs whitespace-nowrap text-fg-subtle max-md:hidden">{hint}</span>
          )}
          <span className={hint ? "shrink-0 max-md:ms-auto" : "ms-auto shrink-0"}>{end}</span>
        </div>
      </div>
    </form>
  );
}
