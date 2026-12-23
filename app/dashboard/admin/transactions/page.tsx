"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  RotateCcw,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  AdminApiError,
  adminFetch,
  type AdminTransaction,
  type Pagination,
} from "@/lib/admin-api"

// Actual Payment attempt statuses (SSLCommerz lifecycle). VALID is the
// only status that counts toward revenue.
const statusOptions = ["VALID", "INITIATED", "FAILED", "CANCELLED"]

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

function paymentBadgeClass(status: string | undefined): string {
  switch ((status ?? "").toUpperCase()) {
    case "VALID":
      return "bg-emerald-50 text-emerald-700"
    case "FAILED":
    case "CANCELLED":
      return "bg-red-50 text-red-700"
    default:
      return "bg-amber-50 text-amber-700"
  }
}

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
}

export default function AdminTransactionsPage() {
  const router = useRouter()
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [totalValidRevenue, setTotalValidRevenue] = useState<number | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false

    async function loadTransactions() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (statusFilter) params.set("status", statusFilter)

        const { data, pagination: pageInfo, summary } =
          await adminFetch<AdminTransaction[]>(
            `/api/admin/transactions?${params.toString()}`
          )
        if (cancelled) return
        setTransactions(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
        setTotalValidRevenue(summary?.totalValidRevenue ?? null)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/transactions")
          return
        }
        setTransactions([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load transactions. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadTransactions()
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
          Payment Transactions
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Every SSLCommerz payment attempt on the platform — one row per
          transaction, including failed and cancelled attempts. This is the
          payment ledger behind the revenue figures, not the order list.
        </p>
      </div>

      {/* Total valid revenue (server-calculated summary) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md">
          <span className="inline-flex rounded-xl bg-[#25324A]/5 p-2.5 text-[#B65F45]">
            <Wallet size={22} />
          </span>
          <p className="mt-4 text-2xl font-bold break-words text-[#25324A]">
            {isLoading && totalValidRevenue === null
              ? "—"
              : `৳${formatAmount(totalValidRevenue ?? 0)}`}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#25324A]">
            Total Valid Revenue (BDT)
          </p>
          <p className="mt-0.5 text-xs leading-5 text-[#6b675c]">
            VALID payments only, one per successful order — failed,
            cancelled and refunded payments excluded.
          </p>
        </div>
      </div>

      {/* Status filter */}
      <section
        aria-label="Filter transactions by status"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 sm:max-w-xs">
          <div className="relative">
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

      {/* States + table */}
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
              <div className="h-4 w-32 rounded bg-[#25324A]/10" />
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
            Couldn&apos;t load transactions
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
      ) : transactions.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <CreditCard size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No transactions found
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {statusFilter
              ? "No payment attempts have this status. Try a different status filter."
              : "No payment attempts have been recorded yet. They will appear here when buyers start checkout."}
          </p>
          {statusFilter && (
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => {
                setStatusFilter("")
                setPage(1)
              }}
              className="mt-6 h-11 px-5 font-semibold text-[#25324A]"
            >
              Clear filter
            </Button>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total}{" "}
            {pagination.total === 1 ? "transaction" : "transactions"} found
          </p>
          <div className="overflow-x-auto rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead>
                <tr className="bg-[#F4F1EA] text-xs tracking-wide text-[#6b675c] uppercase">
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Transaction ID
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Buyer
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Operator
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Crop / Batch
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Amount (BDT)
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Payment Method
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Payment Status
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    Transaction Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8e2d8]">
                {transactions.map((transaction) => (
                  <tr
                    key={transaction._id}
                    className="transition hover:bg-[#F4F1EA]/60"
                  >
                    <td className="px-5 py-4 font-mono text-xs whitespace-nowrap text-[#25324A]">
                      {transaction.tranId?.trim() || "—"}
                    </td>
                    <td className="px-4 py-4 font-medium whitespace-nowrap text-[#25324A]">
                      {transaction.buyerName?.trim() ||
                        transaction.buyerEmail?.trim() ||
                        "Unknown buyer"}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                      {transaction.operatorName?.trim() ||
                        transaction.operatorEmail?.trim() ||
                        "Unknown operator"}
                    </td>
                    <td className="px-4 py-4">
                      <p className="max-w-[240px] font-semibold text-[#25324A]">
                        {transaction.batchTitle?.trim() ||
                          transaction.orderCropName?.trim() ||
                          transaction.cropName?.trim() ||
                          "Harvest batch"}
                      </p>
                      {(transaction.orderCropName?.trim() ||
                        transaction.cropName?.trim()) && (
                        <p className="text-xs text-[#6b675c]">
                          {transaction.orderCropName?.trim() ||
                            transaction.cropName?.trim()}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 font-bold whitespace-nowrap text-[#25324A]">
                      ৳{formatAmount(transaction.amount)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                      {transaction.cardType?.trim() || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${paymentBadgeClass(transaction.status)}`}
                      >
                        {prettyStatus(transaction.status)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                      {formatDate(transaction.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Transaction pages"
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
