import type { ReactNode } from "react";

export type FieldsetProps = {
  /** Visible label above the group, styled like a field's label. */
  legend: string;
  /** Several controls that answer one question, e.g. checkboxes or radio buttons. */
  children: ReactNode;
  hint?: ReactNode;
};

/** A labelled group of controls, such as a list of checkboxes; the label sits above like a field's. */
export function Fieldset({ legend, children, hint }: FieldsetProps) {
  return (
    <fieldset className="grid min-w-0 gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-fg">{legend}</legend>
      <div className="grid min-w-0 gap-1">{children}</div>
      {hint && <p className="text-sm text-fg-subtle">{hint}</p>}
    </fieldset>
  );
}
