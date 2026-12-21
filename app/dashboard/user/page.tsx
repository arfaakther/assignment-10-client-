"use client"

import Link from "next/link"
import {
  ArrowRight,
  Info,
  PackageCheck,
  PackageOpen,
  Scale,
  ShoppingBag,
  Sprout,
  Wallet,
} from "lucide-react"

import { useSession } from "@/lib/auth-client"

// ---------------------------------------------------------------------------
// Data note: the backend currently has NO orders/batches/payments endpoints
// (only /api/health and /api/auth/* exist — verified in the backend code).
// So the statistics and recent-orders sections below deliberately show an
// honest "unavailable" state instead of invented numbers or fake zeros.
// Once the backend exposes the buyer's orders (session-authenticated),
// these sections should fetch that data and compute the statistics from it.
// ---------------------------------------------------------------------------

const stats = [
  {
    label: "Total Orders",
    icon: ShoppingBag,
    description: "All orders you have placed",
  },
  {
    label: "Active Orders",
    icon: PackageCheck,
    description: "Confirmed or dispatched orders",
  },
  {
    label: "Total KG Purchased",
    icon: Scale,
    description: "Quantity from confirmed orders",
  },
  {
    label: "Total Spent",
    icon: Wallet,
    description: "Amount from paid orders (BDT ৳)",
  },
]

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export default function UserDashboardOverviewPage() {
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null

  // First name for a friendlier greeting; falls back gracefully.
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "there"

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <section className="overflow-hidden rounded-3xl bg-[#25324A] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <h1 className="text-2xl font-bold sm:text-3xl">
              {getGreeting()}
              {user ? `, ${firstName}` : ""}!
            </h1>
            <p className="mt-3 leading-7 text-gray-300">
              Welcome to your KrishiHaat dashboard. Pre-order fresh harvests
              directly from verified farmers and follow your orders here.
            </p>
          </div>
          <Link
            href="/batches"
            className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#E7A75B] px-6 font-semibold text-[#25324A] transition hover:bg-[#B65F45] hover:text-white"
          >
            <Sprout size={19} />
            Browse Harvests
          </Link>
        </div>
      </section>

      {/* Statistics cards — values unavailable until the orders API exists */}
      <section aria-label="Order statistics">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-xl bg-[#25324A]/5 p-2.5 text-[#25324A]">
                    <Icon size={22} />
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                    <Info size={12} />
                    Unavailable
                  </span>
                </div>
                <p className="mt-4 text-sm font-medium text-[#6b675c]">
                  {stat.label}
                </p>
                <p
                  className="mt-1 text-3xl font-bold text-[#25324A]/30"
                  aria-label="Not available yet"
                >
                  —
                </p>
                <p className="mt-2 text-sm leading-5 text-[#6b675c]">
                  {stat.description}
                </p>
              </div>
            )
          })}
        </div>
        <p className="mt-3 flex items-start gap-2 text-sm text-[#6b675c]">
          <Info size={15} className="mt-0.5 shrink-0 text-[#B65F45]" />
          <span>
            Statistics are not shown yet because the backend orders service is
            not available. Your real totals will appear here once your orders
            can be loaded.
          </span>
        </p>
      </section>

      {/* Recent orders — unavailable state (no fake orders, no fake zeros) */}
      <section
        aria-label="Recent orders"
        className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e2d8] px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-[#25324A]">Recent Orders</h2>
          <Link
            href="/dashboard/user/orders"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B65F45] underline-offset-4 transition hover:underline"
          >
            View all orders
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <PackageOpen size={32} />
          </span>
          <h3 className="mt-5 text-lg font-bold text-[#25324A]">
            Orders aren&apos;t available yet
          </h3>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            We couldn&apos;t load your orders because the orders service is not
            connected yet. Once it is available, your latest five orders — with
            crop, farm, quantity, amount and status — will show here.
          </p>
          <Link
            href="/batches"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <Sprout size={18} />
            Browse Harvests
          </Link>
        </div>
      </section>
    </div>
  )
}
