"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  PackageCheck,
  PackageOpen,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sprout,
  TrendingUp,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  OperatorSalesApiError,
  operatorSalesFetch,
  type BatchSales,
  type Pagination,
  type SalesOverview,
} from "@/lib/operator-sales-api"

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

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

function statusBadgeClass(status: string | undefined): string {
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

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export default function OperatorSalesPage() {
  const router = useRouter()
  const pathname = usePathname()

  const [overview, setOverview] = useState<SalesOverview | null>(null)
  const [isLoadingOverview, setIsLoadingOverview] = useState(true)
  const [overviewError, setOverviewError] = useState("")

  const [batches, setBatches] = useState<BatchSales[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [isLoadingBatches, setIsLoadingBatches] = useState(true)
  const [batchesError, setBatchesError] = useState("")

  const [accessDenied, setAccessDenied] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Returns true when the error was handled (401 redirect / 403 denied).
  function handleApiError(
    error: unknown,
    setSectionError: (message: string) => void
  ): boolean {
    if (error instanceof OperatorSalesApiError && error.status === 401) {
      const callback = pathname ?? "/dashboard/operator/sales"
      router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
      return true
    }
    if (error instanceof OperatorSalesApiError && error.status === 403) {
      setAccessDenied(true)
      return true
    }
    setSectionError(
      error instanceof OperatorSalesApiError
        ? error.message
        : "Something went wrong. Please try again."
    )
    return false
  }

  useEffect(() => {
    let cancelled = false

    async function loadOverview() {
      setIsLoadingOverview(true)
      setOverviewError("")
      try {
        const { data } = await operatorSalesFetch<SalesOverview>(
          "/api/operator/sales/overview"
        )
        if (!cancelled) setOverview(data)
      } catch (error) {
        if (cancelled) return
        if (!handleApiError(error, setOverviewError)) setOverview(null)
      } finally {
        if (!cancelled) setIsLoadingOverview(false)
      }
    }

    loadOverview()
    return () => {
      cancelled = true
    }
    // handleApiError is a stable-enough local helper for this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  useEffect(() => {
    let cancelled = false

    async function loadBatches() {
      setIsLoadingBatches(true)
      setBatchesError("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
        })
        if (debouncedSearch) params.set("search", debouncedSearch)

        const { data, pagination: pageInfo } = await operatorSalesFetch<
          BatchSales[]
        >(`/api/operator/sales/batches?${params.toString()}`)
        if (cancelled) return
        setBatches(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (!handleApiError(error, setBatchesError)) setBatches([])
      } finally {
        if (!cancelled) setIsLoadingBatches(false)
      }
    }

    loadBatches()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearch, reloadKey])

  const statCards = overview
    ? [
        {
          label: "Total Sales Revenue",
          value: `৳${formatAmount(overview.totalRevenue)}`,
          icon: Wallet,
          note: "Gross paid sales, incl. delivery charges",
        },
        {
          label: "Total Quantity Sold",
          value: `${formatNumber(overview.totalQuantitySold)} kg`,
          icon: Scale,
          note: "From successfully paid orders",
        },
        {
          label: "Successful Orders",
          value: formatNumber(overview.totalPaidOrders),
          icon: ShoppingBag,
          note: "Paid and confirmed orders",
        },
        {
          label: "Total Harvest Batches",
          value: formatNumber(overview.totalBatches),
          icon: Sprout,
          note: "All batches you have published",
        },
        {
          label: "Active Harvest Batches",
          value: formatNumber(overview.totalActiveBatches),
          note: "Currently open for pre-orders",
          icon: PackageCheck,
        },
      ]
    : []

  const totalPages = pagination.totalPages

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <TrendingUp size={28} className="text-[#B65F45]" />
          Sales &amp; Earnings
        </h1>
        <p className="mt-2 max-w-2xl leading-6 text-[#6b675c]">
          Gross sales revenue from successfully paid orders on your harvest
          batches. Amounts include the delivery charges stored on each order —
          this is revenue reported by the server, not profit.
        </p>
      </div>

      {accessDenied ? (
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
            Sales &amp; Earnings is available to verified operators only. If
            your account has not been verified yet, please ask an admin to
            verify it — then sales figures will appear here.
          </p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          {isLoadingOverview ? (
            <div
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
              aria-hidden="true"
            >
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-32 animate-pulse rounded-2xl bg-[#25324A]/10"
                />
              ))}
            </div>
          ) : overviewError ? (
            <div
              className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-10 text-center shadow-sm"
              role="alert"
            >
              <span className="rounded-full bg-red-50 p-3 text-red-600">
                <AlertCircle size={26} />
              </span>
              <p className="mt-4 max-w-md font-medium text-[#25324A]">
                Couldn&apos;t load sales summary
              </p>
              <p className="mt-1 max-w-md text-sm leading-6 text-[#6b675c]">
                {overviewError}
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
            overview && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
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
              </div>
            )
          )}

          {/* Per-batch sales table */}
          <section aria-label="Sales per harvest batch" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#25324A]">
                  Sales per Harvest
                </h2>
                <p className="mt-1 text-sm text-[#6b675c]">
                  Revenue and quantities below come from successfully paid
                  orders only; batches without sales yet show zeros.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search title or crop..."
                  aria-label="Search batches by title or crop name"
                  className={`${inputClass} pl-11`}
                />
              </div>
            </div>

            {isLoadingBatches ? (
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
            ) : batchesError ? (
              <div
                className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-12 text-center shadow-sm"
                role="alert"
              >
                <span className="rounded-full bg-red-50 p-4 text-red-600">
                  <AlertCircle size={30} />
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#25324A]">
                  Couldn&apos;t load batch sales
                </h3>
                <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
                  {batchesError}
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
            ) : batches.length === 0 ? (
              <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
                <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
                  <PackageOpen size={32} />
                </span>
                <h3 className="mt-5 text-lg font-bold text-[#25324A]">
                  {debouncedSearch
                    ? "No batches match your search"
                    : "No harvest batches yet"}
                </h3>
                <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
                  {debouncedSearch
                    ? "Try a different batch title or crop name."
                    : "You haven't published any harvest batches yet. Create your first harvest and its sales will appear here."}
                </p>
                {!debouncedSearch && (
                  <Link
                    href="/dashboard/operator/batches/new"
                    className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
                  >
                    <Plus size={18} />
                    Add New Harvest
                  </Link>
                )}
              </div>
            ) : (
              <>
                <p className="text-sm text-[#6b675c]" aria-live="polite">
                  {pagination.total}{" "}
                  {pagination.total === 1 ? "batch" : "batches"} found
                </p>
                <div className="overflow-x-auto rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
                  <table className="w-full min-w-[920px] text-left text-sm">
                    <thead>
                      <tr className="bg-[#F4F1EA] text-xs tracking-wide text-[#6b675c] uppercase">
                        <th scope="col" className="px-5 py-3.5 font-semibold">
                          Harvest
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          District
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Price/kg
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Total qty
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Qty sold
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Available
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Revenue
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Paid orders
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3.5 font-semibold">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8e2d8]">
                      {batches.map((batch) => (
                        <tr
                          key={batch.batchId}
                          className="transition hover:bg-[#F4F1EA]/60"
                        >
                          <td className="px-5 py-4">
                            <p className="max-w-[220px] font-semibold text-[#25324A]">
                              {batch.title?.trim() ||
                                batch.cropName?.trim() ||
                                "Untitled harvest"}
                            </p>
                            {batch.cropName && (
                              <p className="text-xs text-[#6b675c]">
                                {batch.cropName}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-4 text-[#25324A]">
                            {batch.district?.trim() || "—"}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            ৳{formatAmount(batch.pricePerKg)}/kg
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            {formatNumber(batch.totalKg)} kg
                          </td>
                          <td className="px-4 py-4 font-semibold whitespace-nowrap text-[#25324A]">
                            {formatNumber(batch.quantitySold)} kg
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-[#25324A]">
                            {formatNumber(batch.availableKg)} kg
                          </td>
                          <td className="px-4 py-4 font-bold whitespace-nowrap text-[#25324A]">
                            ৳{formatAmount(batch.totalRevenue)}
                          </td>
                          <td className="px-4 py-4 text-[#25324A]">
                            {formatNumber(batch.paidOrdersCount)}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(batch.status)}`}
                            >
                              {prettyStatus(batch.status)}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <Link
                              href={`/dashboard/operator/sales/${batch.batchId}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 font-semibold whitespace-nowrap text-[#25324A] transition hover:bg-[#F4F1EA]"
                            >
                              <Eye size={15} />
                              View Details
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Batch sales pages"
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
        </>
      )}
    </div>
  )
}
