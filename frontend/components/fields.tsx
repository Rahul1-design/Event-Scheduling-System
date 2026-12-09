import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const control =
  "rounded-lg border border-[#dce5f0] bg-white px-3 text-[#192b45] placeholder:text-[#8492a6] outline-none transition-colors focus:border-[#6b9fe8] focus:ring-2 focus:ring-[#6b9fe8]/30 disabled:bg-[#f4f7fc] disabled:text-[#718096]";

type FieldShellProps = { label: string; hint?: string; children: ReactNode; htmlFor?: string };

function FieldShell({ label, hint, children, htmlFor }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={htmlFor} className="font-medium text-[#263b56]">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-[#718096]">{hint}</p> : null}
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

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string };

export function TextAreaField({ label, hint, id, className = "", ...props }: TextAreaFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <textarea {...props} id={fieldId} className={`min-h-24 py-2 ${control} ${className}`} />
    </FieldShell>
  );
}

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string };

export function SelectField({ label, hint, id, className = "", children, ...props }: SelectFieldProps) {
  const fieldId = id ?? props.name;
  return (
    <FieldShell label={label} hint={hint} htmlFor={fieldId}>
      <select {...props} id={fieldId} className={`h-11 ${control} ${className}`}>
        {children}
      </select>
    </FieldShell>
  );
}
