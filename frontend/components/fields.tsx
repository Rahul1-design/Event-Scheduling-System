"use client";

import { useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Icon } from "./Icon";

const control =
  "w-full rounded-lg border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted/75 outline-none transition-colors duration-150 focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted aria-invalid:border-danger aria-invalid:ring-danger/15";

type FieldShellProps = { label: string; hint?: string; children: ReactNode; htmlFor?: string };

function FieldShell({ label, hint, children, htmlFor }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-2 text-base">
      <label htmlFor={htmlFor} className="text-base font-medium text-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="text-sm leading-6 text-muted">{hint}</p> : null}
    </div>
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string };

export function TextField({ label, hint, id, className = "", ...props }: TextFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <input {...props} id={fieldId} className={`h-11 ${control} ${className}`} />
    </FieldShell>
  );
}

type PasswordFieldProps = Omit<TextFieldProps, "type">;

export function PasswordField({ label, hint, id, className = "", ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <div className="relative">
        <input
          {...props}
          id={fieldId}
          type={visible ? "text" : "password"}
          className={`h-11 pr-11 ${control} ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          title={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          <Icon name={visible ? "eye-off" : "eye"} className="h-[1.1rem] w-[1.1rem]" />
        </button>
      </div>
    </FieldShell>
  );
}

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string };

export function TextAreaField({ label, hint, id, className = "", ...props }: TextAreaFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <textarea {...props} id={fieldId} className={`min-h-28 py-3 ${control} ${className}`} />
    </FieldShell>
  );
}

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string };

export function SelectField({ label, hint, id, className = "", children, ...props }: SelectFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <div className="relative">
        <select {...props} id={fieldId} className={`h-11 appearance-none pr-10 ${control} ${className}`}>
          {children}
        </select>
        <Icon
          name="chevron-down"
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted"
        />
      </div>
    </FieldShell>
  );
}
