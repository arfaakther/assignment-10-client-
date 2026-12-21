"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  RotateCcw,
  Sprout,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  BuyerApiError,
  buyerFetch,
  type BuyerPayment,
  type Pagination,
} from "@/lib/buyer-api"

const statusOptions = ["VALID", "FAILED", "CANCELLED"]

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
  switch ((status ?? "").toUpperCase()) {
    case "VALID":
      return "bg-emerald-50 text-emerald-700"
    case "FAILED":
      return "bg-red-50 text-red-700"
    case "CANCELLED":
      return "bg-[#F4F1EA] text-[#6b675c]"
    default:
      return "bg-[#F4F1EA] text-[#6b675c]"
  }
}

function statusIcon(status: string | undefined) {
  return (status ?? "").toUpperCase() === "VALID" ? (
    <BadgeCheck size={13} />
  ) : (
    <XCircle size={13} />
  )
}

function PaymentRow({ payment }: { payment: BuyerPayment }) {
  return (
    <div className="flex flex-col gap-3 p-5 transition hover:bg-[#F4F1EA]/60 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold text-[#25324A]">
            {payment.cropName?.trim() || "Harvest payment"}
          </p>
          {payment.status?.trim() && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(payment.status)}`}
            >
              {statusIcon(payment.status)}
              {payment.status}
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-xs break-all text-[#6b675c]">
          {payment.tranId || "No transaction ID"}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#6b675c]">
          <span className="flex items-center gap-1.5">
            <CreditCard size={14} className="text-[#25324A]" />
            {/* Payment method is recorded by the gateway at callback time */}
            {payment.cardType?.trim() || "SSLCommerz"}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} className="text-[#25324A]" />
            {formatDate(payment.createdAt)}
          </span>
          <span>
            ৳{formatAmount(payment.amount)}
            {payment.currency ? ` ${payment.currency}` : ""}
          </span>
        </div>
      </div>

      {payment.orderId && (
        <Link
          href={`/dashboard/user/orders/${payment.orderId}`}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
        >
          <Eye size={15} />
          View Order
        </Link>
      )}
    </div>
  )
}

export default function MyPaymentsPage() {
  const router = useRouter()
  const [payments, setPayments] = useState<BuyerPayment[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false

    async function loadPayments() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (statusFilter) params.set("status", statusFilter)

        const { data, pagination: pageInfo } = await buyerFetch<BuyerPayment[]>(
          `/api/payments/my-payments?${params.toString()}`
        )
        if (cancelled) return
        setPayments(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof BuyerApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/user/payments")
          return
        }
        setPayments([])
        setErrorMessage(
          error instanceof BuyerApiError
            ? error.message
            : "We couldn't load your payment history. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadPayments()
    return () => {
      cancelled = true
    }
  }, [page, statusFilter, reloadKey, router])

  const totalPages = pagination.totalPages

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <CreditCard size={28} className="text-[#B65F45]" />
          Payments
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Your SSLCommerz payment history. A record appears here once the
          gateway reports an outcome for one of your orders — this page is
          read-only and never changes a payment status.
        </p>
      </div>

      {/* Status filter */}
      <section
        aria-label="Filter payments by status"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="relative max-w-xs">
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
            aria-label="Filter by payment status"
            className={`${inputClass} appearance-none pr-11`}
          >
            <option value="">All payment statuses</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
          <ChevronDown
            size={17}
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
          />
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
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-6 w-24 rounded-full bg-[#25324A]/10" />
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
            Couldn&apos;t load payments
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
      ) : payments.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <CreditCard size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No payments yet
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {statusFilter
              ? "No payments match this status. Try a different filter to see your full history."
              : "You haven't made any payments yet. Payments will appear here once you complete a pre-order checkout."}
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
            {pagination.total} {pagination.total === 1 ? "payment" : "payments"}{" "}
            found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {payments.map((payment) => (
              <PaymentRow key={payment._id} payment={payment} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Payment pages"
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
