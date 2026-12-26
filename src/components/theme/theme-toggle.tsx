"use client";

import { Moon, Sun } from "lucide-react";
import { useRootAttribute } from "./root-attribute";
import { THEME_STORAGE_KEY } from "./theme-boot";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useRootAttribute("class", (root) => root.classList.contains("dark"), false);

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the class change still applies.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-sm border border-line text-ink hover:border-line-strong hover:bg-subtle md:h-9 md:w-9 ${className}`}
    >
      {dark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
