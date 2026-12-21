"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  ShoppingBag,
  Sprout,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  BuyerApiError,
  buyerFetch,
  type BuyerOrder,
  type Pagination,
} from "@/lib/buyer-api"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

const orderStatusOptions = [
  "pending_payment",
  "confirmed",
  "dispatched",
  "delivered",
  "cancelled",
]

const paymentStatusOptions = [
  "unpaid",
  "paid",
  "failed",
  "refund_pending",
  "refunded",
]

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
    : "—"
}

function formatAmount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—"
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

function OrderRow({ order }: { order: BuyerOrder }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(order.batchImage ?? order.batchInfo?.image)
  // The list endpoint returns order snapshots (no live batch join),
  // so a harvest date only shows when the API provides one.
  const harvestDate = order.batchInfo?.harvestDate

  return (
    <div className="flex flex-col gap-4 p-5 transition hover:bg-[#F4F1EA]/60 lg:flex-row lg:items-center">
      {/* Batch image */}
      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F1EA] text-[#B65F45]">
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
          <Sprout size={26} />
        )}
      </div>

      {/* Main info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-[#25324A]">
            {order.batchTitle?.trim() ||
              order.cropName?.trim() ||
              "Untitled harvest"}
          </h3>
          <span className="font-mono text-xs text-[#6b675c]">
            #{order._id.slice(0, 8)}
          </span>
        </div>
        <p className="mt-1 text-sm text-[#6b675c]">
          {order.cropName?.trim() || "Crop not specified"}
          {order.operatorName?.trim() && ` · ${order.operatorName}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#6b675c]">
          <span className="flex items-center gap-1.5">
            <Scale size={14} className="text-[#25324A]" />
            {formatNumber(order.quantityKg)} kg × ৳
            {formatAmount(order.pricePerKg)}/kg
            {typeof order.deliveryCharge === "number" &&
            Number.isFinite(order.deliveryCharge)
              ? ` + ৳${formatAmount(order.deliveryCharge)} delivery`
              : ""}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} className="text-[#25324A]" />
            Ordered {formatDate(order.createdAt)}
          </span>
          {harvestDate && (
            <span className="flex items-center gap-1.5">
              <Sprout size={14} className="text-[#25324A]" />
              Harvest {formatDate(harvestDate)}
            </span>
          )}
          {order.district?.trim() && (
            <span className="flex items-center gap-1.5">
              <MapPin size={14} className="text-[#25324A]" />
              {order.district}
            </span>
          )}
        </div>
      </div>

      {/* Amount + statuses + link */}
      <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end">
        <p className="w-full font-bold text-[#25324A] lg:w-auto">
          ৳{formatAmount(order.totalAmount)}
        </p>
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
        <Link
          href={`/dashboard/user/orders/${order._id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
        >
          <Eye size={15} />
          View Details
        </Link>
      </div>
    </div>
  )
}

export default function MyOrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<BuyerOrder[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [paymentFilter, setPaymentFilter] = useState("")
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (debouncedSearch) params.set("search", debouncedSearch)
        if (statusFilter) params.set("status", statusFilter)
        if (paymentFilter) params.set("paymentStatus", paymentFilter)

        const { data, pagination: pageInfo } = await buyerFetch<BuyerOrder[]>(
          `/api/orders/mine?${params.toString()}`
        )
        if (cancelled) return
        setOrders(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof BuyerApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/user/orders")
          return
        }
        setOrders([])
        setErrorMessage(
          error instanceof BuyerApiError
            ? error.message
            : "We couldn't load your orders. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadOrders()
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch, statusFilter, paymentFilter, reloadKey, router])

  const totalPages = pagination.totalPages
  const hasActiveFilters = Boolean(
    debouncedSearch || statusFilter || paymentFilter
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <ShoppingBag size={28} className="text-[#B65F45]" />
          My Orders
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Your harvest pre-orders, newest first — including payment status for
          each order.
        </p>
      </div>

      {/* Search + filters */}
      <section
        aria-label="Search and filter orders"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_220px_220px]">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by batch title, crop or order ID..."
              aria-label="Search orders"
              className={`${inputClass} pl-11`}
            />
          </div>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by order status"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All order statuses</option>
              {orderStatusOptions.map((status) => (
                <option key={status} value={status}>
                  {prettyStatus(status)}
                </option>
              ))}
            </select>
            <ChevronDown
              size={17}
              className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
            />
          </div>
          <div className="relative">
            <select
              value={paymentFilter}
              onChange={(event) => {
                setPaymentFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by payment status"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All payment statuses</option>
              {paymentStatusOptions.map((status) => (
                <option key={status} value={status}>
                  {prettyStatus(status)}
                </option>
              ))}
            </select>
            <ChevronDown
              size={17}
              className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
            />
          </div>
        </div>
      </section>

      {/* States + list */}
      {isLoading ? (
        <div
          className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
          aria-hidden="true"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-4 border-b border-[#e8e2d8] p-5 last:border-b-0"
            >
              <div className="h-16 w-20 rounded-xl bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-6 w-32 rounded-full bg-[#25324A]/10" />
            </div>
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
            Couldn&apos;t load your orders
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
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <ShoppingBag size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No orders yet
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {hasActiveFilters
              ? "No orders match your search and filters. Try different keywords or statuses."
              : "You haven't pre-ordered any harvests yet. Browse what's in season and reserve your share before harvest day."}
          </p>
          <Link
            href="/batches"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <Sprout size={18} />
            Browse Harvest Batches
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "order" : "orders"}{" "}
            found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {orders.map((order) => (
              <OrderRow key={order._id} order={order} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Order pages"
              className="flex flex-wrap items-center justify-center gap-4"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={17} />
                Previous
              </button>
              <p
                className="text-sm font-medium text-[#25324A]"
                aria-live="polite"
              >
                Page {pagination.page} of {totalPages}
              </p>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight size={17} />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
