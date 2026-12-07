import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';

const base =
  'w-full rounded-xl border border-ligne bg-white px-4 py-3 text-encre placeholder:text-gris/50 disabled:bg-creme disabled:text-gris';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

function FieldShell({
  label,
  error,
  hint,
  hideLabel,
  inputId,
  children,
}: FieldProps & { hideLabel?: boolean; inputId: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-encre'}>
        {label}
      </label>
      {children}
      {hint && !error && <span className="text-xs text-gris">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  hideLabel?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, className = '', hideLabel, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} hideLabel={hideLabel} inputId={inputId}>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`${base} ${error ? 'border-red-500' : ''} ${className}`}
        {...rest}
      />
      {error && (
        <span id={`${inputId}-error`} className="sr-only">
          {error}
        </span>
      )}
    </FieldShell>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, id, className = '', ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} inputId={inputId}>
      <textarea
        ref={ref}
        id={inputId}
        aria-invalid={!!error || undefined}
        className={`${base} min-h-28 ${error ? 'border-red-500' : ''} ${className}`}
        {...rest}
      />
    </FieldShell>
  );
});

export interface SelectProps extends InputHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  options: { value: string; label: string }[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, id, options, className = '', ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} inputId={inputId}>
      <select
        ref={ref}
        id={inputId}
        className={`${base} ${error ? 'border-red-500' : ''} ${className}`}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
});
