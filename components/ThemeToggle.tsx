"use client"

import { useSyncExternalStore } from "react"
import { useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"

// Visible dark/light toggle backed by next-themes (already installed and
// configured in components/theme-provider.tsx with class strategy +
// system default + localStorage persistence + no-flash script).
// Rendering waits for mount so server and first client paint agree
// (no hydration mismatch); a same-size placeholder prevents layout shift.
export function ThemeToggle({
  variant = "navbar",
}: {
  variant?: "navbar" | "sidebar"
}) {
  const { resolvedTheme, setTheme } = useTheme()
  // False on the server/first paint, true once hydrated — avoids both
  // hydration mismatches and a wrong-icon flash.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const isDark = resolvedTheme === "dark"
  const label = isDark ? "Switch to light mode" : "Switch to dark mode"

  function toggle() {
    setTheme(isDark ? "light" : "dark")
  }

  if (!mounted) {
    return variant === "sidebar" ? (
      <span
        aria-hidden="true"
        className="mt-4 flex h-10 w-full items-center gap-3 rounded-lg px-3"
      >
        <Moon size={18} className="text-transparent" />
        <span className="text-sm text-transparent">Dark mode</span>
      </span>
    ) : (
      <span
        aria-hidden="true"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d8d2c4] bg-white"
      >
        <Moon size={18} className="text-transparent" />
      </span>
    )
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        title={label}
        className="mt-4 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-300 transition hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-[#E7A75B]/60 focus-visible:outline-none"
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
        {isDark ? "Light mode" : "Dark mode"}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d8d2c4] bg-white text-[#25324A] transition hover:text-[#B65F45] focus-visible:ring-2 focus-visible:ring-[#B65F45]/40 focus-visible:outline-none"
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
