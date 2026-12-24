"use client"

import Link from "next/link"
import { Tractor } from "lucide-react"

import { useSession } from "@/lib/auth-client"
import type { UserRole } from "@/lib/auth-client"

// Same role -> dashboard mapping used in the Navbar and login page.
// Unknown/missing roles safely fall back to the buyer ("user") dashboard.
function getDashboardPath(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "/dashboard/operator"
    case "admin":
      return "/dashboard/admin"
    default:
      return "/dashboard/user"
  }
}

// "Become an Operator" button on the home page. Already logged-in users
// go to their own role's dashboard instead of the registration form, so
// a buyer can never accidentally create a second account. Logged-out
// users keep the existing registration flow (/register).
export function BecomeOperatorButton() {
  const { data: session, isPending, error } = useSession()

  // Wait until the session has loaded (and handle errors safely as
  // "logged out") before deciding where this button should go.
  const user = !isPending && !error ? (session?.user ?? null) : null
  const href = user ? getDashboardPath(user.role) : "/register"

  return (
    <Link
      href={href}
      // Do not navigate anywhere while the session is still loading.
      onClick={isPending ? (event) => event.preventDefault() : undefined}
      aria-disabled={isPending || undefined}
      className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/30 bg-white/5 px-6 font-semibold text-white backdrop-blur transition hover:bg-white/15"
    >
      <Tractor size={18} />
      Become an Operator
    </Link>
  )
}
