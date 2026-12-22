"use client";

import { Icon } from "@/components/Icon";
import { useTheme } from "@/lib/theme";

type ThemeToggleProps = {
  className?: string;
  variant?: "nav" | "surface";
};

export function ThemeToggle({ className = "", variant = "nav" }: ThemeToggleProps) {
  const { toggleTheme } = useTheme();
  const style =
    variant === "nav"
      ? "border-white/15 bg-white/5 text-nav-text hover:border-white/30 hover:bg-white/10"
      : "border-line bg-surface text-ink hover:border-primary/40 hover:bg-canvas";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Light theme enabled"
      title="Light theme"
      className={`group inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${style} ${className}`}
    >
      <Icon name="sun" className="h-[1.1rem] w-[1.1rem]" />
    </button>
  );
}
