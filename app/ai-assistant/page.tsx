"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ShieldAlert, Sprout } from "lucide-react"

import { AiAssistantChat } from "@/components/dashboard/AiAssistantChat"
import { useSession } from "@/lib/auth-client"

// Standalone AI Harvest Assistant at /ai-assistant (public chrome from
// the root layout provides the site header/footer). Access still
// requires a session: buyers and verified operators may chat, admins
// go to their dashboard, and unverified operators see an access notice
// (the backend would 403 their messages either way).
export default function StandaloneAssistantPage() {
  const router = useRouter()
  const { data: sessionData, isPending } = useSession()
  const user = sessionData?.user ?? null

  useEffect(() => {
    if (isPending) return
    if (!user) {
      router.replace("/login?callbackURL=/ai-assistant")
    } else if (user.role === "admin") {
      router.replace("/dashboard/admin")
    }
  }, [isPending, user, router])

  if (isPending || !user || user.role === "admin") {
    return (
      <main className="bg-[#F4F1EA]">
        <div
          className="mx-auto w-full max-w-4xl animate-pulse space-y-6 px-4 py-10 sm:px-6 lg:px-8"
          aria-hidden="true"
        >
          <div className="h-10 w-64 rounded bg-[#25324A]/10" />
          <div className="h-[480px] rounded-3xl bg-[#25324A]/10" />
        </div>
      </main>
    )
  }

  if (user.role === "operator" && user.isVerified !== true) {
    return (
      <main className="bg-[#F4F1EA]">
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
          <div
            className="flex flex-col items-center rounded-3xl border border-amber-200 bg-white px-6 py-14 text-center shadow-sm"
            role="alert"
          >
            <span className="rounded-full bg-amber-50 p-4 text-amber-600">
              <ShieldAlert size={32} />
            </span>
            <h1 className="mt-5 text-2xl font-bold text-[#25324A]">
              Assistant available to verified operators
            </h1>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              Your operator account hasn&apos;t been verified yet, so the AI
              Harvest Assistant is not available. Please ask an admin to verify
              your account first.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard/operator"
                className="inline-flex h-11 items-center rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
              >
                Go to Operator Dashboard
              </Link>
              <Link
                href="/batches"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-5 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
              >
                <Sprout size={17} />
                Browse Harvests
              </Link>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-[#F4F1EA]">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <AiAssistantChat
          variant={user.role === "operator" ? "operator" : "buyer"}
        />
      </div>
    </main>
  )
}
