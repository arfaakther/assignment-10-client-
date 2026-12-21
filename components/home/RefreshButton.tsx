"use client"

import { useRouter } from "next/navigation"

// Re-runs the server-side data fetching for the current page
// (used as the "Try again" action in the featured harvests
// error state on the homepage).
export function RefreshButton({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const router = useRouter()

  return (
    <button
      type="button"
      onClick={() => router.refresh()}
      className={className}
    >
      {children}
    </button>
  )
}
