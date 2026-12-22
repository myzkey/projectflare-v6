import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export type FieldProps = {
  /** Visible label, above the control; it also names the control inside. */
  label: string;
  children: ReactNode;
  /** A short note under the control, e.g. what the value is used for. */
  hint?: ReactNode;
  /** What is wrong with the value: the control gets a red border and this sentence shows under it. */
  error?: string | null;
};

/** A label above a control, with an optional hint or error under it. */
export function Field({ label, children, hint, error }: FieldProps) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label data-invalid={error ? "" : undefined} className="group/field grid min-w-0 gap-1.5">
        <span className="text-sm font-medium text-fg">{label}</span>
        {children}
      </label>
      {error ? (
        <p role="alert" className="flex min-w-0 items-start gap-1 text-sm text-danger [&_svg]:mt-0.5 [&_svg]:size-3.5">
          <CircleAlert aria-hidden="true" className="shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p className="min-w-0 text-sm text-fg-subtle">{hint}</p>
      )}
    </div>
  );
}
