import { AlertIcon } from "@/components/icons";

/** Label + control + hint/error. Pass the control as children with matching `id`,
 *  `aria-invalid` and `aria-describedby={`${id}-msg`}`. */
export function Field({
  id,
  label,
  required,
  optional,
  hint,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <label htmlFor={id} className="label flex items-center gap-1">
        {label}
        {required && <span className="text-rose-500" aria-hidden="true">*</span>}
        {optional && <span className="text-xs font-normal text-slate-400">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="field-error" role="alert">
          <AlertIcon size={13} /> {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Spread onto an input to wire it to its <Field>. */
export const fieldProps = (id: string, error?: string) => ({
  id,
  name: id,
  "aria-invalid": error ? (true as const) : undefined,
  "aria-describedby": `${id}-msg`,
});
