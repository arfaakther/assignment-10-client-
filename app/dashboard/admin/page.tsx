"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  BadgeCheck,
  CircleCheck,
  Clock,
  CreditCard,
  Package,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  Sprout,
  Tractor,
  Users,
  UserRound,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminUserAvatar } from "@/components/dashboard/AdminUserAvatar"
import { AdminApiError, adminFetch, type AdminStats } from "@/lib/admin-api"

function formatDate(value: string | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function roleBadgeClass(role: string | undefined): string {
  switch (role) {
    case "admin":
      return "bg-red-50 text-red-700"
    case "operator":
      return "bg-amber-50 text-amber-700"
    default:
      return "bg-emerald-50 text-emerald-700"
  }
}

function roleLabel(role: string | undefined): string {
  switch (role) {
    case "admin":
      return "Admin"
    case "operator":
      return "Operator"
    default:
      return "Buyer"
  }
}

export default function AdminOverviewPage() {
  const router = useRouter()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadStats() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const { data } = await adminFetch<AdminStats>("/api/admin/stats")
        if (!cancelled) setStats(data)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin")
          return
        }
        setStats(null)
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load dashboard statistics. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadStats()
    return () => {
      cancelled = true
    }
  }, [reloadKey, router])

  const statCards = stats
    ? [
        {
          label: "Total Registered Users",
          value: stats.totalUsers,
          icon: Users,
        },
        { label: "Total Buyers", value: stats.totalBuyers, icon: UserRound },
        {
          label: "Total Operators",
          value: stats.totalOperators,
          icon: Tractor,
        },
        {
          label: "Verified Operators",
          value: stats.verifiedOperators,
          icon: BadgeCheck,
        },
        {
          label: "Pending Operator Verification",
          value: stats.pendingOperators,
          icon: Clock,
        },
        {
          label: "Total Harvest Batches",
          value: stats.totalBatches,
          icon: Package,
        },
        {
          label: "Open Harvest Batches",
          value: stats.openBatches,
          icon: PackageCheck,
        },
        { label: "Total Orders", value: stats.totalOrders, icon: ShoppingBag },
        {
          label: "Pending Payments",
          value: stats.pendingPayments,
          icon: CreditCard,
        },
        {
          label: "Completed Orders",
          value: stats.completedOrders,
          icon: CircleCheck,
        },
      ]
    : []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <Sprout size={28} className="text-[#B65F45]" />
          Admin Overview
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Platform statistics from the live database — users, operators,
          harvests and orders at a glance.
        </p>
      </div>

      {isLoading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
          aria-hidden="true"
        >
          {Array.from({ length: 10 }).map((_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl bg-[#25324A]/10"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div
          className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-14 text-center shadow-sm"
          role="alert"
        >
          <span className="rounded-full bg-red-50 p-4 text-red-600">
            <AlertCircle size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            Couldn&apos;t load statistics
          </h2>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            {errorMessage}
          </p>
          <Button
            type="button"
            size="lg"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-6 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
          >
            <RotateCcw size={17} />
            Try again
          </Button>
        </div>
      ) : stats ? (
        <>
          {/* Statistics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {statCards.map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <span className="inline-flex rounded-xl bg-[#25324A]/5 p-2.5 text-[#B65F45]">
                    <Icon size={22} />
                  </span>
                  <p className="mt-4 text-3xl font-bold text-[#25324A]">
                    {card.value.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#6b675c]">
                    {card.label}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Recent registrations */}
          <section
            aria-label="Recent registrations"
            className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
          >
            <h2 className="border-b border-[#e8e2d8] px-5 py-4 font-bold text-[#25324A] sm:px-6">
              Recent Registrations
            </h2>
            {stats.recentUsers.length === 0 ? (
              <p className="px-6 py-10 text-center text-[#6b675c]">
                No users have registered yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#e8e2d8]">
                {stats.recentUsers.map((user) => (
                  <li
                    key={user._id}
                    className="flex items-center gap-3 px-5 py-3.5 sm:px-6"
                  >
                    <AdminUserAvatar
                      user={user}
                      className="h-10 w-10 shrink-0 text-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#25324A]">
                        {user.name || "Unnamed user"}
                      </p>
                      <p className="truncate text-sm text-[#6b675c]">
                        {user.email}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClass(user.role)}`}
                      >
                        {roleLabel(user.role)}
                      </span>
                      <p className="mt-1 text-xs text-[#6b675c]">
                        {formatDate(user.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
