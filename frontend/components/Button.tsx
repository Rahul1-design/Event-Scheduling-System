import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  variant?: Variant;
  size?: "md" | "sm";
};

const variants: Record<Variant, string> = {
  primary:
    "border border-transparent bg-[#244b7a] text-white hover:bg-[#193b65] disabled:bg-[#6b7c93] disabled:text-white",
  secondary:
    "border border-[#dce5f0] bg-white text-[#244b7a] hover:border-[#a8c9ed] hover:bg-[#eaf1fa] disabled:text-[#718096]",
  danger:
    "border border-[#e2b6bd] bg-white text-[#b4233a] hover:bg-[#fbe9ec] disabled:text-[#718096]",
  ghost: "border border-transparent text-[#3d6fb8] hover:bg-[#eaf1fa] disabled:text-[#718096]",
};

const sizes = { md: "h-11 px-4 text-sm", sm: "h-9 px-3 text-sm" };

export function buttonClasses(variant: Variant = "primary", size: "md" | "sm" = "md", extra = ""): string {
  return `inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${extra}`;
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
