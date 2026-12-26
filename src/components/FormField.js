import { useId } from "react";

// One labelled field: label, control, hint and an inline error, all linked for screen readers.
// `as` picks the control ("input" by default, or "textarea" / "select"); other props go to the control.
// `autoFocus` marks the field a dialog should focus first (see Modal).
export default function FormField({
  label,
  error,
  hint,
  required = false,
  autoFocus = false,
  as: Control = "input",
  ...controlProps
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="form-field">
      <label htmlFor={id}>
        <span>
          {label}
          {required && (
            <span className="required-mark" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
      </label>
      <Control
        id={id}
        aria-required={required || undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        data-autofocus={autoFocus ? "" : undefined}
        {...controlProps}
      />
      {hint && (
        <span className="field-hint" id={hintId}>
          {hint}
        </span>
      )}
      {error && (
        <span className="error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}
