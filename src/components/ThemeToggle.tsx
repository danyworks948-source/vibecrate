"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // One-time mount flag to defer theme-dependent rendering until
    // after hydration (next-themes' documented SSR-mismatch fix).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Avoid a hydration mismatch: render a stable placeholder until mounted.
  if (!mounted) {
    return <div className="h-9 w-9 rounded-full border border-line" aria-hidden />;
  }

  const dark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-cream transition-colors hover:border-amber"
    >
      {dark ? "☀" : "☾"}
    </button>
  );
}
