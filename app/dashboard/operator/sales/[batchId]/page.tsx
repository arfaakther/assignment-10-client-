"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  PackageCheck,
  PackageOpen,
  Phone,
  RotateCcw,
  Scale,
  SearchX,
  ShieldAlert,
  Sprout,
  Tractor,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  OperatorSalesApiError,
  operatorSalesFetch,
  type BatchPaidOrder,
  type BatchSalesDetail,
  type OperatorOrder,
  type Pagination,
} from "@/lib/operator-sales-api"

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
    : "0"
}

function formatAmount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "0"
}

function formatDate(value: string | undefined | null): string {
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

function batchStatusBadgeClass(status: string | undefined): string {
  switch ((status ?? "").toLowerCase()) {
    case "open":
      return "bg-emerald-50 text-emerald-700"
    case "dispatched":
      return "bg-amber-50 text-amber-700"
    case "delivered":
      return "bg-[#25324A] text-white"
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

function SummaryItem({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="rounded-xl bg-[#F4F1EA] p-4">
      <p className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
        {label}
      </p>
      <p className="mt-1 font-bold break-words text-[#25324A]">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-[#6b675c]">{sub}</p>}
    </div>
  )
}

export default function BatchSalesDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>
}) {
  const { batchId } = use(params)
  const router = useRouter()
  const pathname = usePathname()
  const isValidId = OBJECT_ID_PATTERN.test(batchId)

  const [detail, setDetail] = useState<BatchSalesDetail | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(isValidId)
  const [errorMessage, setErrorMessage] = useState("")
  const [isAccessDenied, setIsAccessDenied] = useState(false)
  const [isNotFound, setIsNotFound] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [page, setPage] = useState(1)

  // All orders (every status) for this batch, via the operator orders
  // endpoint — includes buyer phone/address/district for fulfilment,
  // which the paid-sales detail above deliberately withholds. Loaded
  // independently so a failure here never hides the sales summary.
  const [allOrders, setAllOrders] = useState<OperatorOrder[]>([])
  const [allPagination, setAllPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [allPage, setAllPage] = useState(1)
  const [isLoadingAll, setIsLoadingAll] = useState(false)
  const [allOrdersError, setAllOrdersError] = useState("")
  const [allReloadKey, setAllReloadKey] = useState(0)

  useEffect(() => {
    // Malformed ids never reach the API — the render below derives
    // the not-found state directly from isValidId.
    if (!isValidId) {
      return
    }

    let cancelled = false

    async function loadDetail() {
      setIsLoading(true)
      setErrorMessage("")
      setIsAccessDenied(false)
      setIsNotFound(false)
      try {
        const { data, pagination: pageInfo } =
          await operatorSalesFetch<BatchSalesDetail>(
            `/api/operator/sales/batches/${encodeURIComponent(batchId)}?page=${page}&limit=10`
          )
        if (cancelled) return
        setDetail(data)
        if (data.pagination) setPagination(data.pagination)
        else if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        setDetail(null)
        if (error instanceof OperatorSalesApiError && error.status === 401) {
          const callback = pathname ?? `/dashboard/operator/sales/${batchId}`
          router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
          return
        }
        if (error instanceof OperatorSalesApiError && error.status === 403) {
          setIsAccessDenied(true)
          return
        }
        if (
          error instanceof OperatorSalesApiError &&
          (error.status === 404 || error.status === 400)
        ) {
          // Another operator's batch returns the same 404 as a missing one.
          setIsNotFound(true)
          return
        }
        setErrorMessage(
          error instanceof OperatorSalesApiError
            ? error.message
            : "We couldn't load this batch's sales. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadDetail()
    return () => {
      cancelled = true
    }
  }, [batchId, isValidId, page, reloadKey, pathname, router])

  useEffect(() => {
    if (!isValidId) return
    let cancelled = false

    async function loadAllOrders() {
      setIsLoadingAll(true)
      setAllOrdersError("")
      try {
        const params = new URLSearchParams({
          batchId,
          page: String(allPage),
          limit: "10",
        })
        const { data, pagination: pageInfo } =
          await operatorSalesFetch<OperatorOrder[]>(
            `/api/orders/operator/mine?${params.toString()}`
          )
        if (cancelled) return
        setAllOrders(Array.isArray(data) ? data : [])
        if (pageInfo) setAllPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        setAllOrders([])
        if (error instanceof OperatorSalesApiError && error.status === 401) {
          const callback = pathname ?? `/dashboard/operator/sales/${batchId}`
          router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
          return
        }
        setAllOrdersError(
          error instanceof OperatorSalesApiError
            ? error.message
            : "We couldn't load all orders for this batch. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoadingAll(false)
      }
    }

    loadAllOrders()
    return () => {
      cancelled = true
    }
  }, [batchId, isValidId, allPage, allReloadKey, pathname, router])

  const totalPages = pagination.totalPages
  const allTotalPages = allPagination.totalPages
  const batch = detail?.batch

  return (
    <div className="space-y-6">
      {/* Back link + breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-sm"
      >
        <Link
          href="/dashboard/operator/sales"
          className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
        >
          <ArrowLeft size={16} />
          Sales &amp; Earnings
        </Link>
        <ChevronRight size={15} className="text-[#6b675c]" aria-hidden="true" />
        <span className="font-medium text-[#25324A]">
          {batch?.title?.trim() || "Batch sales"}
        </span>
      </nav>

      {isLoading ? (
        <div className="animate-pulse space-y-6" aria-hidden="true">
          <div className="h-44 rounded-2xl bg-[#25324A]/10" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-24 rounded-xl bg-[#25324A]/10" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-[#25324A]/10" />
        </div>
      ) : isAccessDenied ? (
        <div
          className="flex flex-col items-center rounded-2xl border border-amber-200 bg-white px-6 py-14 text-center shadow-sm"
          role="alert"
        >
          <span className="rounded-full bg-amber-50 p-4 text-amber-600">
            <ShieldAlert size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            Access denied
          </h1>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            Sales details are available to verified operators only. If your
            account has not been verified yet, please ask an admin to verify it.
          </p>
          <Link
            href="/dashboard/operator/sales"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <ArrowLeft size={17} />
            Back to Sales &amp; Earnings
          </Link>
        </div>
      ) : !isValidId || isNotFound || !detail ? (
        <div className="flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <SearchX size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            {errorMessage ? "Couldn't load batch sales" : "Batch not found"}
          </h1>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {errorMessage ||
              "This harvest batch doesn't exist or doesn't belong to your operator account."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard/operator/sales"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <ArrowLeft size={17} />
              Back to Sales &amp; Earnings
            </Link>
            {errorMessage && (
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => setReloadKey((key) => key + 1)}
                className="h-11 px-5 font-semibold text-[#25324A]"
              >
                <RotateCcw size={17} />
                Try again
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Batch summary */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl font-bold break-words text-[#25324A]">
                  {batch?.title?.trim() ||
                    batch?.cropName?.trim() ||
                    "Harvest batch"}
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#B65F45]">
                  <Sprout size={15} />
                  {batch?.cropName?.trim() || "Crop not specified"}
                  {batch?.category && (
                    <span className="text-[#6b675c]">· {batch.category}</span>
                  )}
                </p>
                {(batch?.farmName?.trim() || batch?.operatorName?.trim()) && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#6b675c]">
                    <Tractor size={15} className="text-[#25324A]" />
                    {batch.farmName?.trim() || batch.operatorName}
                  </p>
                )}
              </div>
              {batch?.status && (
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${batchStatusBadgeClass(batch.status)}`}
                >
                  {prettyStatus(batch.status)}
                </span>
              )}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryItem
                label="District"
                value={batch?.district?.trim() || "Not specified"}
              />
              <SummaryItem
                label="Price per kg"
                value={`৳${formatAmount(batch?.pricePerKg)}`}
              />
              <SummaryItem
                label="Total quantity"
                value={`${formatNumber(batch?.totalKg)} kg`}
              />
              <SummaryItem
                label="Available quantity"
                value={`${formatNumber(batch?.availableKg)} kg`}
              />
              <SummaryItem
                label="Quantity sold"
                value={`${formatNumber(detail.totalQuantitySold)} kg`}
                sub="From successfully paid orders"
              />
              <SummaryItem
                label="Total sales revenue"
                value={`৳${formatAmount(detail.totalRevenue)}`}
                sub="Gross paid sales, incl. delivery charges"
              />
              <SummaryItem
                label="Total orders"
                value={
                  isLoadingAll ? "…" : formatNumber(allPagination.total)
                }
                sub="All statuses on this batch"
              />
              <SummaryItem
                label="Successful paid orders"
                value={formatNumber(detail.totalPaidOrders)}
              />
              <SummaryItem
                label="Harvest date"
                value={formatDate(batch?.harvestDate)}
              />
            </div>
          </section>

          {/* Paid orders */}
          <section
            aria-label="Paid orders for this batch"
            className="space-y-4"
          >
            <div>
              <h2 className="text-xl font-bold text-[#25324A]">Paid Orders</h2>
              <p className="mt-1 text-sm text-[#6b675c]">
                Only successfully paid orders count toward the revenue above.
                Buyer contact details and transaction IDs are never shown here.
              </p>
            </div>

            {detail.orders.length === 0 ? (
              <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-12 text-center shadow-sm">
                <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
                  <PackageCheck size={30} />
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#25324A]">
                  No paid orders yet
                </h3>
                <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
                  This batch has no successfully paid orders yet, so its sales
                  totals are currently zero.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead>
                      <tr className="bg-[#F4F1EA] text-xs tracking-wide text-[#6b675c] uppercase">
                        <th scope="col" className="px-5 py-3.5 font-semibold">
                          Order
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Buyer
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Quantity
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Amount paid
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Payment status
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Order status
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Order date
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Payment date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8e2d8]">
                      {detail.orders.map((order: BatchPaidOrder) => (
                        <tr
                          key={order.orderId}
                          className="transition hover:bg-[#F4F1EA]/60"
                        >
                          <td className="px-5 py-4 font-mono text-xs whitespace-nowrap text-[#25324A]">
                            #{order.orderId.slice(0, 8)}
                          </td>
                          <td className="px-4 py-4 font-medium whitespace-nowrap text-[#25324A]">
                            {order.buyerName?.trim() || "Unknown buyer"}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            {formatNumber(order.quantityKg)} kg
                          </td>
                          <td className="px-4 py-4 font-bold whitespace-nowrap text-[#25324A]">
                            ৳{formatAmount(order.amountPaid)}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${paymentStatusBadgeClass(order.paymentStatus)}`}
                            >
                              {prettyStatus(order.paymentStatus)}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${orderStatusBadgeClass(order.orderStatus)}`}
                            >
                              {prettyStatus(order.orderStatus)}
                            </span>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            {formatDate(order.orderDate)}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            {order.paymentDate
                              ? formatDate(order.paymentDate)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Paid order pages"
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
          </section>

          {/* All orders for this batch (fulfilment details) */}
          <section
            aria-label="All orders for this batch"
            className="space-y-4"
          >
            <div>
              <h2 className="text-xl font-bold text-[#25324A]">All Orders</h2>
              <p className="mt-1 text-sm text-[#6b675c]">
                Every order on this batch, including unpaid and cancelled
                ones. Buyer phone and delivery details are shown here so
                you can fulfil paid orders — revenue above still counts
                paid orders only.
              </p>
            </div>

            {isLoadingAll ? (
              <div
                className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
                aria-hidden="true"
              >
                {Array.from({ length: 3 }).map((_, index) => (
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
            ) : allOrdersError ? (
              <div
                className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-10 text-center shadow-sm"
                role="alert"
              >
                <span className="rounded-full bg-red-50 p-3 text-red-600">
                  <AlertCircle size={26} />
                </span>
                <p className="mt-4 max-w-md font-medium text-[#25324A]">
                  Couldn&apos;t load all orders
                </p>
                <p className="mt-1 max-w-md text-sm leading-6 text-[#6b675c]">
                  {allOrdersError}
                </p>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setAllReloadKey((key) => key + 1)}
                  className="mt-5 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
                >
                  <RotateCcw size={17} />
                  Try again
                </Button>
              </div>
            ) : allOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-12 text-center shadow-sm">
                <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
                  <PackageOpen size={30} />
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#25324A]">
                  No orders yet
                </h3>
                <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
                  No buyer has ordered from this batch yet. Orders will list
                  the buyer&apos;s phone and delivery address here.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm text-[#6b675c]" aria-live="polite">
                  {allPagination.total}{" "}
                  {allPagination.total === 1 ? "order" : "orders"} in total
                </p>
                <div className="overflow-x-auto rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
                  <table className="w-full min-w-[1080px] text-left text-sm">
                    <thead>
                      <tr className="bg-[#F4F1EA] text-xs tracking-wide text-[#6b675c] uppercase">
                        <th scope="col" className="px-5 py-3.5 font-semibold">
                          Order
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Buyer
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Phone
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          District
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Delivery Address
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Quantity
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Amount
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
                      {allOrders.map((order) => (
                        <tr
                          key={order._id}
                          className="transition hover:bg-[#F4F1EA]/60"
                        >
                          <td className="px-5 py-4 font-mono text-xs whitespace-nowrap text-[#25324A]">
                            #{order._id.slice(0, 8)}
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

                {allTotalPages > 1 && (
                  <nav
                    aria-label="All order pages"
                    className="flex flex-wrap items-center justify-center gap-4"
                  >
                    <button
                      type="button"
                      disabled={allPage <= 1}
                      onClick={() =>
                        setAllPage((current) => Math.max(1, current - 1))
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
                      Page {allPagination.page} of {allTotalPages}
                    </p>
                    <button
                      type="button"
                      disabled={allPage >= allTotalPages}
                      onClick={() =>
                        setAllPage((current) =>
                          Math.min(allTotalPages, current + 1)
                        )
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
          </section>

          {/* Cross-links */}
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/operator/sales"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-5 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
            >
              <ArrowLeft size={17} />
              Back to Sales &amp; Earnings
            </Link>
            <Link
              href={`/dashboard/operator/orders?batchId=${encodeURIComponent(batchId)}`}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-5 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
            >
              <ClipboardList size={17} />
              View in Orders
            </Link>
            {batch?.status && batch.status !== "cancelled" && batchId && (
              <Link
                href={`/batches/${batchId}`}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
              >
                <Scale size={17} />
                View public batch page
              </Link>
            )}
            <span className="inline-flex items-center gap-1.5 text-sm text-[#6b675c]">
              <Wallet size={15} className="text-[#B65F45]" />
              Revenue is reported gross paid sales — no wallet or payout is
              handled here.
            </span>
          </div>
        </>
      )}
    </div>
  )
}
