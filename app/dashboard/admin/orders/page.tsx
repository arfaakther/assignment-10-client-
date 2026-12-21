"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  ShoppingBag,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  AdminApiError,
  adminFetch,
  type AdminOrder,
  type Pagination,
} from "@/lib/admin-api"

const statusOptions = [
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

function formatAmount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—"
}

function statusBadgeClass(status: string | undefined): string {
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

function paymentBadgeClass(status: string | undefined): string {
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

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

export default function AdminOrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<AdminOrder[]>([])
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

        const { data, pagination: pageInfo } = await adminFetch<AdminOrder[]>(
          `/api/admin/orders?${params.toString()}`
        )
        if (cancelled) return
        setOrders(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/orders")
          return
        }
        setOrders([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load orders. Please try again."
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <ShoppingBag size={28} className="text-[#B65F45]" />
          Order Management
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Every buyer pre-order on the platform. Payment status is controlled by
          the verified SSLCommerz flow and cannot be changed here.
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
              placeholder="Search by buyer or batch title..."
              aria-label="Search orders by buyer or batch title"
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
              {statusOptions.map((status) => (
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
              <div className="h-10 w-24 rounded bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-6 w-28 rounded-full bg-[#25324A]/10" />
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
            Couldn&apos;t load orders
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
            No orders found
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {debouncedSearch || statusFilter || paymentFilter
              ? "No orders match your search and filters. Try different keywords or statuses."
              : "No orders have been placed on KrishiHaat yet."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "order" : "orders"}{" "}
            found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {orders.map((order) => (
              <div
                key={order._id}
                className="flex flex-col gap-3 p-5 transition hover:bg-[#F4F1EA]/60 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-[#25324A]">
                      {order.batchTitle?.trim() ||
                        order.cropName?.trim() ||
                        "Untitled harvest"}
                    </p>
                    <span className="font-mono text-xs text-[#6b675c]">
                      #{order._id.slice(0, 8)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#6b675c]">
                    Buyer:{" "}
                    <span className="font-medium text-[#25324A]">
                      {order.buyerName?.trim() || "Unknown buyer"}
                    </span>
                    {order.cropName && ` · ${order.cropName}`}
                    {order.district && ` · ${order.district}`}
                  </p>
                  <p className="mt-0.5 text-sm text-[#6b675c]">
                    {formatDate(order.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-[#6b675c]">
                    {formatAmount(order.quantityKg)} kg
                  </span>
                  <span className="font-bold text-[#25324A]">
                    ৳{formatAmount(order.totalAmount)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(order.status)}`}
                  >
                    {prettyStatus(order.status)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentBadgeClass(order.paymentStatus)}`}
                  >
                    {prettyStatus(order.paymentStatus)}
                  </span>
                </div>
              </div>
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
