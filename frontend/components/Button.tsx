import type { ButtonHTMLAttributes } from "react";
import { Icon } from "./Icon";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  variant?: Variant;
  size?: "md" | "sm";
};

const variants: Record<Variant, string> = {
  primary:
    "border border-transparent bg-primary text-primary-contrast shadow-sm hover:bg-primary-strong disabled:opacity-50",
  secondary:
    "border border-line bg-surface text-ink shadow-sm hover:border-accent hover:bg-accent-soft hover:text-accent-strong disabled:opacity-50",
  danger:
    "border border-danger/30 bg-danger-soft text-danger hover:border-danger/50 hover:bg-danger/10 disabled:opacity-50",
  ghost: "border border-transparent text-accent-strong hover:bg-accent-soft disabled:opacity-50",
};

const sizes = { md: "h-11 px-4 text-sm", sm: "h-9 px-3 text-sm" };

export function buttonClasses(variant: Variant = "primary", size: "md" | "sm" = "md", extra = ""): string {
  return `inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${variants[variant]} ${sizes[size]} ${extra}`;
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
      {pending ? (
        <>
          <Icon name="loader" className="h-4 w-4" />
          Please wait...
        </>
      ) : (
        children
      )}
    </button>
  );
}
