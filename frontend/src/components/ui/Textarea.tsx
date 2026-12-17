
import type { TextareaHTMLAttributes } from "react";

interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export default function Textarea({
  label,
  error,
  id,
  className = "",
  ...props
}: TextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <div className="form-field">
      <label className="form-label" htmlFor={textareaId}>
        {label}
      </label>

      <textarea
        id={textareaId}
        className={`form-textarea ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${textareaId}-error` : undefined}
        {...props}
      />

      {error && (
        <span id={`${textareaId}-error`} className="form-error">
          {error}
        </span>
      )}
    </div>
  );
}
