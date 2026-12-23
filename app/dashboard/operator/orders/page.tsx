"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  PackageOpen,
  Phone,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShoppingBag,
  Sprout,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  OperatorSalesApiError,
  operatorSalesFetch,
  type BatchSalesDetail,
  type OperatorOrder,
  type Pagination,
} from "@/lib/operator-sales-api"

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

const ORDER_STATUS_OPTIONS = [
  { value: "", label: "All order statuses" },
  { value: "pending_payment", label: "Pending Payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "dispatched", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
]

const PAYMENT_STATUS_OPTIONS = [
  { value: "", label: "All payment statuses" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refund_pending", label: "Refund Pending" },
  { value: "refunded", label: "Refunded" },
]

interface BatchOption {
  _id?: string
  title?: string
  cropName?: string
  status?: string
}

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

function OperatorOrdersContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // "View Orders" links from My Batches / Edit pass ?batchId=… — treated
  // only as a filter preset; the server still scopes every result to
  // the authenticated operator's own batches.
  const initialBatchId = searchParams.get("batchId") ?? ""
  const initialBatchIdValid = OBJECT_ID_PATTERN.test(initialBatchId)

  const [batchOptions, setBatchOptions] = useState<BatchOption[]>([])
  const [batchId, setBatchId] = useState(
    initialBatchIdValid ? initialBatchId : ""
  )
  const [status, setStatus] = useState("")
  const [paymentStatus, setPaymentStatus] = useState("")
  const [page, setPage] = useState(1)

  const [orders, setOrders] = useState<OperatorOrder[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [isAccessDenied, setIsAccessDenied] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  // Per-batch summary (paid KG sold / remaining / revenue) from the
  // existing sales-detail endpoint, shown only when one batch is picked.
  // Tagged with its batchId so a stale summary is never shown for a
  // different selection.
  const [batchSummary, setBatchSummary] = useState<{
    batchId: string
    data: BatchSalesDetail
  } | null>(null)

  // Batch filter options: the operator's own batches.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await operatorSalesFetch<BatchOption[]>(
          "/api/batches/operator/mine?page=1&limit=100"
        )
        if (!cancelled) setBatchOptions(Array.isArray(data) ? data : [])
      } catch {
        // The orders list below surfaces real auth/network errors; the
        // dropdown simply stays with "All batches" (+ selected batch).
        if (!cancelled) setBatchOptions([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      setIsLoading(true)
      setErrorMessage("")
      setIsAccessDenied(false)
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
        })
        if (batchId) params.set("batchId", batchId)
        if (status) params.set("status", status)
        if (paymentStatus) params.set("paymentStatus", paymentStatus)

        const { data, pagination: pageInfo } =
          await operatorSalesFetch<OperatorOrder[]>(
            `/api/orders/operator/mine?${params.toString()}`
          )
        if (cancelled) return
        setOrders(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        setOrders([])
        if (error instanceof OperatorSalesApiError && error.status === 401) {
          const callback = pathname ?? "/dashboard/operator/orders"
          router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
          return
        }
        if (error instanceof OperatorSalesApiError && error.status === 403) {
          setIsAccessDenied(true)
          return
        }
        setErrorMessage(
          error instanceof OperatorSalesApiError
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId, status, paymentStatus, page, reloadKey])

  // Summary strip for the selected batch (best-effort: the orders table
  // above remains authoritative if this secondary fetch fails).
  useEffect(() => {
    if (!batchId) return
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await operatorSalesFetch<BatchSalesDetail>(
          `/api/operator/sales/batches/${encodeURIComponent(batchId)}?page=1&limit=1`
        )
        if (!cancelled) setBatchSummary({ batchId, data })
      } catch {
        // Best-effort strip only — failure leaves the previous/no summary.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [batchId])

  const selectedBatch = batchOptions.find((b) => b._id === batchId)
  const totalPages = pagination.totalPages
  const hasFilters = Boolean(batchId || status || paymentStatus)

  function resetAndReload() {
    setPage(1)
    setReloadKey((key) => key + 1)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <ClipboardList size={28} className="text-[#B65F45]" />
          Orders
        </h1>
        <p className="mt-2 max-w-2xl leading-6 text-[#6b675c]">
          Orders placed on your harvest batches. Buyer phone, delivery
          district and address are shown so you can fulfil each delivery —
          you only ever see orders on your own batches.
        </p>
      </div>

      {isAccessDenied ? (
        <div
          className="flex flex-col items-center rounded-2xl border border-amber-200 bg-white px-6 py-14 text-center shadow-sm"
          role="alert"
        >
          <span className="rounded-full bg-amber-50 p-4 text-amber-600">
            <ShieldAlert size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            Access denied
          </h2>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            Orders are available to verified operators only. If your account
            has not been verified yet, please ask an admin to verify it —
            then your orders will appear here.
          </p>
        </div>
      ) : (
        <>
          {/* Filters */}
          <section
            aria-label="Filter orders"
            className="grid gap-4 rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm sm:grid-cols-3"
          >
            <div className="space-y-2">
              <label
                htmlFor="orders-batch"
                className="text-sm font-semibold text-[#25324A]"
              >
                Harvest Batch
              </label>
              <select
                id="orders-batch"
                value={batchId}
                onChange={(event) => {
                  setBatchId(event.target.value)
                  setPage(1)
                }}
                className={`${inputClass} appearance-none ${
                  batchId ? "" : "text-[#9a9584]"
                }`}
              >
                <option value="">All my batches</option>
                {batchId &&
                  !batchOptions.some((b) => b._id === batchId) && (
                    <option value={batchId}>Selected batch</option>
                  )}
                {batchOptions.map((batch) => (
                  <option key={batch._id} value={batch._id}>
                    {batch.title?.trim() ||
                      batch.cropName?.trim() ||
                      "Untitled harvest"}
                    {batch.status ? ` (${prettyStatus(batch.status)})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="orders-status"
                className="text-sm font-semibold text-[#25324A]"
              >
                Order Status
              </label>
              <select
                id="orders-status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value)
                  setPage(1)
                }}
                className={`${inputClass} appearance-none ${
                  status ? "" : "text-[#9a9584]"
                }`}
              >
                {ORDER_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="orders-payment-status"
                className="text-sm font-semibold text-[#25324A]"
              >
                Payment Status
              </label>
              <select
                id="orders-payment-status"
                value={paymentStatus}
                onChange={(event) => {
                  setPaymentStatus(event.target.value)
                  setPage(1)
                }}
                className={`${inputClass} appearance-none ${
                  paymentStatus ? "" : "text-[#9a9584]"
                }`}
              >
                {PAYMENT_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Per-batch summary strip */}
          {batchId && batchSummary?.batchId === batchId && (
            <section
              aria-label="Selected batch summary"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {[
                {
                  label: "Total Orders",
                  value: formatNumber(pagination.total),
                  note: "All statuses on this batch",
                  icon: ShoppingBag,
                },
                {
                  label: "Total KG Sold",
                  value: `${formatNumber(batchSummary.data.totalQuantitySold)} kg`,
                  note: "From successfully paid orders",
                  icon: Scale,
                },
                {
                  label: "KG Remaining",
                  value: `${formatNumber(batchSummary.data.batch.availableKg)} kg`,
                  note: "Still unsold on this batch",
                  icon: Sprout,
                },
                {
                  label: "Revenue (Paid)",
                  value: `৳${formatAmount(batchSummary.data.totalRevenue)}`,
                  note: "Gross paid sales, incl. delivery",
                  icon: Wallet,
                },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md"
                  >
                    <span className="inline-flex rounded-xl bg-[#25324A]/5 p-2.5 text-[#B65F45]">
                      <Icon size={22} />
                    </span>
                    <p className="mt-4 text-2xl font-bold break-words text-[#25324A]">
                      {card.value}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#25324A]">
                      {card.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[#6b675c]">
                      {card.note}
                    </p>
                  </div>
                )
              })}
            </section>
          )}

          {/* Orders table / states */}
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
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                    <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
                  </div>
                  <div className="h-8 w-24 rounded-lg bg-[#25324A]/10" />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div
              className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-12 text-center shadow-sm"
              role="alert"
            >
              <span className="rounded-full bg-red-50 p-4 text-red-600">
                <AlertCircle size={30} />
              </span>
              <h2 className="mt-4 text-lg font-bold text-[#25324A]">
                Couldn&apos;t load your orders
              </h2>
              <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
                {errorMessage}
              </p>
              <Button
                type="button"
                size="lg"
                onClick={resetAndReload}
                className="mt-5 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
              >
                <RotateCcw size={17} />
                Try again
              </Button>
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
              <span className="inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
                <PackageOpen size={32} />
              </span>
              <h2 className="mt-5 text-lg font-bold text-[#25324A]">
                {hasFilters
                  ? "No orders match these filters"
                  : "No orders yet"}
              </h2>
              <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
                {hasFilters
                  ? "Try a different batch or status filter — orders are only ever taken on your own batches."
                  : "When buyers pre-order from your harvest batches, their orders will appear here with delivery details."}
              </p>
              {hasFilters ? (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setBatchId("")
                    setStatus("")
                    setPaymentStatus("")
                    setPage(1)
                  }}
                  className="mt-6 h-11 px-5 font-semibold text-[#25324A]"
                >
                  Clear filters
                </Button>
              ) : (
                <Link
                  href="/dashboard/operator/batches"
                  className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
                >
                  <Sprout size={18} />
                  View My Batches
                </Link>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-[#6b675c]" aria-live="polite">
                {pagination.total}{" "}
                {pagination.total === 1 ? "order" : "orders"} found
                {selectedBatch &&
                  ` for "${
                    selectedBatch.title?.trim() ||
                    selectedBatch.cropName?.trim() ||
                    "selected batch"
                  }"`}
              </p>
              <div className="overflow-x-auto rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
                <table className="w-full min-w-[1080px] text-left text-sm">
                  <thead>
                    <tr className="bg-[#F4F1EA] text-xs tracking-wide text-[#6b675c] uppercase">
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Order
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Batch / Crop
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Buyer
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Phone
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Delivery District
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Delivery Address
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Quantity
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Total Amount
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Order Status
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Payment Status
                      </th>
                      <th scope="col" className="px-4 py-3.5 font-semibold">
                        Order Date
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8e2d8]">
                    {orders.map((order) => (
                      <tr
                        key={order._id}
                        className="transition hover:bg-[#F4F1EA]/60"
                      >
                        <td className="px-5 py-4 font-mono text-xs whitespace-nowrap text-[#25324A]">
                          #{order._id.slice(0, 8)}
                        </td>
                        <td className="px-4 py-4">
                          <p className="max-w-[220px] font-semibold text-[#25324A]">
                            {order.batchTitle?.trim() ||
                              order.cropName?.trim() ||
                              "Harvest batch"}
                          </p>
                          {order.cropName && (
                            <p className="text-xs text-[#6b675c]">
                              {order.cropName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4 font-medium whitespace-nowrap text-[#25324A]">
                          {order.buyerName?.trim() || "Unknown buyer"}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                          {order.buyerPhone?.trim() ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Phone size={13} className="text-[#6b675c]" />
                              {order.buyerPhone}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                          {order.district?.trim() || "—"}
                        </td>
                        <td className="max-w-[240px] px-4 py-4 text-[#25324A]">
                          <span className="line-clamp-2">
                            {order.deliveryAddress?.trim() || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                          {formatNumber(order.quantityKg)} kg
                        </td>
                        <td className="px-4 py-4 font-bold whitespace-nowrap text-[#25324A]">
                          ৳{formatAmount(order.totalAmount)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${orderStatusBadgeClass(order.status)}`}
                          >
                            {prettyStatus(order.status)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${paymentStatusBadgeClass(order.paymentStatus)}`}
                          >
                            {prettyStatus(order.paymentStatus)}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                          {formatDate(order.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Order pages"
                  className="flex flex-wrap items-center justify-center gap-4"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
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
        </>
      )}
    </div>
  )
}

function OrdersFallback() {
  return (
    <div className="animate-pulse space-y-6" aria-hidden="true">
      <div className="h-10 w-64 rounded bg-[#25324A]/10" />
      <div className="h-24 rounded-2xl bg-[#25324A]/10" />
      <div className="h-72 rounded-2xl bg-[#25324A]/10" />
    </div>
  )
}

// useSearchParams needs a Suspense boundary during prerendering.
export default function OperatorOrdersPage() {
  return (
    <Suspense fallback={<OrdersFallback />}>
      <OperatorOrdersContent />
    </Suspense>
  )
}
