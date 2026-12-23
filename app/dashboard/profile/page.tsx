"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle, UserRound } from "lucide-react"

import { useSession } from "@/lib/auth-client"

// Shared profile route (/dashboard/profile). Each role keeps its own
// role-specific profile page (10 existing UX), so this route simply
// forwards the signed-in user to the right one based on their session
// role — the same mapping the Navbar dropdown uses. Logged-out users
// are sent to login first. Authorization is unchanged: every target
// page sits behind its role dashboard layout + backend checks.
export default function SharedProfilePage() {
  const router = useRouter()
  const { data: sessionData, isPending } = useSession()
  const user = sessionData?.user ?? null

  useEffect(() => {
    if (isPending) return
    if (!user) {
      router.replace("/login?callbackURL=/dashboard/profile")
      return
    }
    const profilePath =
      user.role === "operator"
        ? "/dashboard/operator/profile"
        : user.role === "admin"
          ? "/dashboard/admin/profile"
          : "/dashboard/user/profile"
    router.replace(profilePath)
  }, [isPending, user, router])

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F1EA] px-4">
      <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-10 text-center shadow-sm">
        <span className="inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
          {isPending ? (
            <LoaderCircle size={32} className="animate-spin" />
          ) : (
            <UserRound size={32} />
          )}
        </span>
        <h1 className="mt-5 text-lg font-bold text-[#25324A]">
          Redirecting to your profile…
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6b675c]">
          Taking you to the profile page for your account.
        </p>
      </div>
    </main>
  )
}
