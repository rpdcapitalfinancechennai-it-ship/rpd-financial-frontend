import { useId } from "react";

// One tick box with its question and an inline error, linked for screen readers. It is FormField's companion for a
// yes/no answer: the label sits beside the box, and the whole line can be pressed.
// Other props (checked, onChange) go to the box.
export default function CheckboxField({ label, error, required = false, ...controlProps }) {
  const errorId = `${useId()}-error`;

  return (
    <div className="form-field">
      <label className="check-label">
        <input
          type="checkbox"
          aria-required={required || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          {...controlProps}
        />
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
      {error && (
        <span className="error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}
