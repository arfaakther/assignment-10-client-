"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Eye,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Scale,
  ShoppingBag,
  Sprout,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useSession } from "@/lib/auth-client"
import { BuyerApiError, buyerFetch, type BuyerOrder } from "@/lib/buyer-api"

// Same Express backend origin pattern used across the project
// (only needed to resolve relative batch image paths).
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// An order counts toward purchased quantity / money spent only when it
// was successfully paid AND reached a successful fulfillment status.
// Failed, cancelled, pending-payment and refunded orders never count.
const SUCCESSFUL_ORDER_STATUSES = ["confirmed", "dispatched", "delivered"]

interface OverviewStats {
  totalOrders: number
  activeOrders: number
  totalKgPurchased: number
  totalSpent: number
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US")
}

function formatAmount(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 })
}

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

function getImageSrc(image: string | undefined): string | null {
  const value = image?.trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value
  return `${API_BASE_URL}/${value.replace(/^\//, "")}`
}

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function orderStatusBadgeClass(status: string | undefined): string {
  switch ((status ?? "").toLowerCase()) {
    case "confirmed":
    case "delivered":
      return "bg-emerald-50 text-emerald-700"
    case "dispatched":
      return "bg-amber-50 text-amber-700"
    case "cancelled":
      return "bg-red-50 text-red-700"
    default:
      return "bg-[#F4F1EA] text-[#6b675c]"
  }
}

function paymentStatusBadgeClass(status: string | undefined): string {
  switch ((status ?? "").toLowerCase()) {
    case "paid":
      return "bg-emerald-50 text-emerald-700"
    case "failed":
    case "refund_pending":
    case "refunded":
      return "bg-red-50 text-red-700"
    default:
      return "bg-amber-50 text-amber-700"
  }
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

function RecentOrderRow({ order }: { order: BuyerOrder }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(order.batchImage ?? order.batchInfo?.image)

  return (
    <div className="flex items-center gap-4 px-5 py-4 transition hover:bg-[#F4F1EA]/60 sm:px-6">
      <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F1EA] text-[#B65F45]">
        {imageSrc && !imageError ? (
          // Plain <img>: batch images can come from any domain.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={order.batchTitle ?? order.cropName ?? "Harvest batch"}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Sprout size={24} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[#25324A]">
          {order.batchTitle?.trim() ||
            order.cropName?.trim() ||
            "Untitled harvest"}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-[#6b675c]">
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} />
            {formatDate(order.createdAt)}
          </span>
          <span>
            {formatNumber(order.quantityKg ?? 0)} kg · ৳
            {formatAmount(order.totalAmount ?? 0)}
          </span>
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${orderStatusBadgeClass(order.status)}`}
          >
            {prettyStatus(order.status)}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentStatusBadgeClass(order.paymentStatus)}`}
          >
            {prettyStatus(order.paymentStatus)}
          </span>
        </div>
      </div>

      <Link
        href={`/dashboard/user/orders/${order._id}`}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
      >
        <Eye size={15} />
        View
      </Link>
    </div>
  )
}

export default function UserDashboardOverviewPage() {
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "there"

  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [recentOrders, setRecentOrders] = useState<BuyerOrder[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadOverview() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        // Latest orders + the grand total in one request.
        const [recentResult, confirmedResult, dispatchedResult] =
          await Promise.all([
            buyerFetch<BuyerOrder[]>("/api/orders/mine?page=1&limit=5"),
            buyerFetch<BuyerOrder[]>(
              "/api/orders/mine?page=1&limit=1&status=confirmed"
            ),
            buyerFetch<BuyerOrder[]>(
              "/api/orders/mine?page=1&limit=1&status=dispatched"
            ),
          ])
        if (cancelled) return

        // Paid totals: walk every paid page (100 at a time) so sums
        // stay correct however many orders the buyer has, counting
        // only successfully processed paid orders.
        let totalKgPurchased = 0
        let totalSpent = 0
        let paidPage = 1
        let paidTotalPages = 1
        while (paidPage <= paidTotalPages) {
          const { data: paidOrders, pagination } = await buyerFetch<
            BuyerOrder[]
          >(`/api/orders/mine?page=${paidPage}&limit=100&paymentStatus=paid`)
          if (cancelled) return
          paidTotalPages = pagination?.totalPages ?? 1
          for (const paidOrder of Array.isArray(paidOrders) ? paidOrders : []) {
            if (
              paidOrder.status &&
              SUCCESSFUL_ORDER_STATUSES.includes(paidOrder.status)
            ) {
              if (typeof paidOrder.quantityKg === "number") {
                totalKgPurchased += paidOrder.quantityKg
              }
              if (typeof paidOrder.totalAmount === "number") {
                totalSpent += paidOrder.totalAmount
              }
            }
          }
          paidPage += 1
        }

        if (cancelled) return
        setRecentOrders(
          Array.isArray(recentResult.data) ? recentResult.data : []
        )
        setStats({
          totalOrders: recentResult.pagination?.total ?? 0,
          activeOrders:
            (confirmedResult.pagination?.total ?? 0) +
            (dispatchedResult.pagination?.total ?? 0),
          totalKgPurchased,
          totalSpent: Math.round(totalSpent * 100) / 100,
        })
      } catch (error) {
        if (cancelled) return
        if (error instanceof BuyerApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/user")
          return
        }
        setStats(null)
        setRecentOrders([])
        setErrorMessage(
          error instanceof BuyerApiError
            ? error.message
            : "We couldn't load your dashboard statistics. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadOverview()
    return () => {
      cancelled = true
    }
  }, [reloadKey, router])

  const statCards = stats
    ? [
        {
          label: "Total Orders",
          value: formatNumber(stats.totalOrders),
          icon: ShoppingBag,
          description: "All orders you have placed",
        },
        {
          label: "Active Orders",
          value: formatNumber(stats.activeOrders),
          icon: PackageCheck,
          description: "Confirmed or dispatched orders",
        },
        {
          label: "Total KG Purchased",
          value: `${formatNumber(stats.totalKgPurchased)} kg`,
          icon: Scale,
          description: "Quantity from successfully paid orders",
        },
        {
          label: "Total Spent",
          value: `৳${formatAmount(stats.totalSpent)}`,
          icon: Wallet,
          description: "Amount from successfully paid orders (BDT ৳)",
        },
      ]
    : []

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

      {/* Statistics cards (real totals from the buyer's own orders) */}
      <section aria-label="Order statistics">
        {isLoading ? (
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            aria-hidden="true"
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-2xl bg-[#25324A]/10"
              />
            ))}
          </div>
        ) : errorMessage ? (
          <div
            className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-10 text-center shadow-sm"
            role="alert"
          >
            <span className="rounded-full bg-red-50 p-3 text-red-600">
              <AlertCircle size={26} />
            </span>
            <h2 className="mt-4 font-bold text-[#25324A]">
              Couldn&apos;t load your statistics
            </h2>
            <p className="mt-1 max-w-md text-sm leading-6 text-[#6b675c]">
              {errorMessage}
            </p>
            <Button
              type="button"
              size="lg"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-5 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
            >
              <RotateCcw size={17} />
              Try again
            </Button>
          </div>
        ) : (
          stats && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {statCards.map((stat) => {
                const Icon = stat.icon
                return (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md"
                  >
                    <span className="inline-flex rounded-xl bg-[#25324A]/5 p-2.5 text-[#25324A]">
                      <Icon size={22} />
                    </span>
                    <p className="mt-4 text-3xl font-bold text-[#25324A]">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#25324A]">
                      {stat.label}
                    </p>
                    <p className="mt-0.5 text-sm leading-5 text-[#6b675c]">
                      {stat.description}
                    </p>
                  </div>
                )
              })}
            </div>
          )
        )}
      </section>

      {/* Recent orders */}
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

        {isLoading ? (
          <div
            className="animate-pulse divide-y divide-[#e8e2d8]"
            aria-hidden="true"
          >
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-4 px-5 py-4 sm:px-6"
              >
                <div className="h-14 w-16 rounded-xl bg-[#25324A]/10" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                  <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
                </div>
                <div className="h-9 w-20 rounded-lg bg-[#25324A]/10" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="rounded-full bg-red-50 p-4 text-red-600">
              <AlertCircle size={30} />
            </span>
            <h3 className="mt-4 font-bold text-[#25324A]">
              Couldn&apos;t load recent orders
            </h3>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              {errorMessage}
            </p>
            <Button
              type="button"
              size="lg"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-5 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
            >
              <RotateCcw size={17} />
              Try again
            </Button>
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
              <PackageOpen size={32} />
            </span>
            <h3 className="mt-5 text-lg font-bold text-[#25324A]">
              No orders yet
            </h3>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              You haven&apos;t pre-ordered any harvests yet. Browse what&apos;s
              in season and reserve your share before harvest day.
            </p>
            <Link
              href="/batches"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <Sprout size={18} />
              Browse Harvests
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#e8e2d8]">
            {recentOrders.map((order) => (
              <RecentOrderRow key={order._id} order={order} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
