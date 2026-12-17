"use client";

import { Icon } from "@/components/Icon";
import { useTheme } from "@/lib/theme";

type ThemeToggleProps = {
  className?: string;
  variant?: "nav" | "surface";
};

export function ThemeToggle({ className = "", variant = "nav" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const style =
    variant === "nav"
      ? "border-white/15 bg-white/5 text-nav-text hover:border-white/30 hover:bg-white/10"
      : "border-line bg-surface text-ink hover:border-accent hover:bg-canvas";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title="Toggle color theme"
      suppressHydrationWarning
      className={`group inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${style} ${className}`}
    >
      <Icon name="sun" className="h-[1.1rem] w-[1.1rem] dark:hidden" />
      <Icon name="moon" className="hidden h-[1.1rem] w-[1.1rem] dark:block" />
    </button>
  );
}
