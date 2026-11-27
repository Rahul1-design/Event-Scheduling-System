import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonClasses } from "./Button";

type LinkButtonProps = ComponentProps<typeof Link> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "md" | "sm";
};

export function LinkButton({ variant = "primary", size = "md", className = "", ...props }: LinkButtonProps) {
  return <Link {...props} className={buttonClasses(variant, size, className)} />;
}
