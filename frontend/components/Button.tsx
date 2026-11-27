import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  variant?: Variant;
  size?: "md" | "sm";
};

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-strong disabled:bg-slate-400",
  secondary: "border border-line bg-surface text-ink hover:bg-canvas disabled:text-slate-400",
  danger: "border border-danger/40 bg-surface text-danger hover:bg-danger-soft disabled:text-slate-400",
  ghost: "text-accent hover:bg-accent-soft disabled:text-slate-400",
};

const sizes = { md: "h-11 px-4 text-sm", sm: "h-9 px-3 text-sm" };

export function buttonClasses(variant: Variant = "primary", size: "md" | "sm" = "md", extra = ""): string {
  return `inline-flex items-center justify-center rounded-md font-medium disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  pending = false,
  variant = "primary",
  size = "md",
  children,
  disabled,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || pending} className={buttonClasses(variant, size, className)}>
      {pending ? "Please wait..." : children}
    </button>
  );
}
