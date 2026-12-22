import type { ComponentProps } from "react";

export type RowCheckboxProps = Omit<ComponentProps<"input">, "className" | "style" | "type"> & {
  /** Read aloud: the checkbox has no visible label of its own (e.g. the row's title). */
  "aria-label": string;
};

/**
 * A bare checkbox for the start of a table row, e.g. to mark a task done. On phones it is 18px, inside a 44px tap
 * area that overlaps the space around it (12px before it) instead of making the row taller.
 */
export function RowCheckbox(props: RowCheckboxProps) {
  return (
    // The label makes the whole tap area toggle the box; the box keeps its own accessible name.
    <label className="inline-flex shrink-0 cursor-pointer max-md:-my-3 max-md:-ms-3 max-md:size-tap max-md:items-center max-md:justify-center">
      <input
        type="checkbox"
        className="m-0 size-[15px] shrink-0 cursor-pointer accent-ink disabled:cursor-not-allowed disabled:opacity-50 max-md:size-[18px]"
        {...props}
      />
    </label>
  );
}
