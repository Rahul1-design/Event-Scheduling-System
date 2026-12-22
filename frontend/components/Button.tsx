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
    "border border-transparent bg-primary text-primary-contrast hover:bg-primary-strong disabled:opacity-55",
  secondary:
    "border border-line bg-surface text-ink hover:border-primary/40 hover:bg-canvas disabled:opacity-55",
  danger:
    "border border-danger/30 bg-danger-soft text-danger hover:border-danger/50 hover:bg-danger/10 disabled:opacity-55",
  ghost: "border border-transparent text-primary hover:bg-canvas disabled:opacity-55",
};

const sizes = { md: "h-11 px-5 text-base", sm: "h-9 px-3.5 text-sm" };

export function buttonClasses(variant: Variant = "primary", size: "md" | "sm" = "md", extra = ""): string {
  return `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${extra}`;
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
          <Icon name="loader" className="h-4 w-4 animate-spin" />
          Please wait...
        </>
      ) : (
        children
      )}
    </button>
  );
}
