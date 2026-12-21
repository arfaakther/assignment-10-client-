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
  Package,
  RotateCcw,
  Scale,
  Search,
  Sprout,
  Tractor,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  AdminApiError,
  adminFetch,
  type AdminBatch,
  type Pagination,
} from "@/lib/admin-api"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// All 64 districts of Bangladesh (same list used across the project).
const districts = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapainawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokati",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
]

const statusOptions = ["open", "dispatched", "delivered", "cancelled"]

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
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

function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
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

function BatchRow({ batch }: { batch: AdminBatch }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(batch.image)
  const statusLabel = batch.status
    ? batch.status.charAt(0).toUpperCase() + batch.status.slice(1)
    : null
  const farmOrOperator = batch.farmName?.trim() || batch.operatorName?.trim()

  return (
    <div className="flex flex-col gap-4 p-5 transition hover:bg-[#F4F1EA]/60 sm:flex-row sm:items-center">
      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F1EA] text-[#B65F45]">
        {imageSrc && !imageError ? (
          // Plain <img>: batch images can come from any domain.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={batch.title ?? batch.cropName ?? "Harvest batch"}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Sprout size={26} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-[#25324A]">
            {batch.title?.trim() ||
              batch.cropName?.trim() ||
              "Untitled harvest"}
          </h3>
          {statusLabel && batch.status && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(batch.status)}`}
            >
              {statusLabel}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#6b675c]">
          {batch.cropName?.trim() || "Crop not specified"}
          {batch.category && ` · ${batch.category}`}
          {farmOrOperator && (
            <span className="inline-flex items-center gap-1">
              {" · "}
              <Tractor size={13} />
              {farmOrOperator}
            </span>
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#6b675c]">
          <span className="flex items-center gap-1.5">
            <MapPin size={14} className="text-[#25324A]" />
            {batch.district?.trim() || "Not specified"}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} className="text-[#25324A]" />
            Harvest {formatDate(batch.harvestDate)}
          </span>
          <span className="flex items-center gap-1.5">
            <Scale size={14} className="text-[#25324A]" />
            {formatNumber(batch.availableKg)} / {formatNumber(batch.totalKg)} kg
          </span>
          <span>Created {formatDate(batch.createdAt)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
        <p className="font-bold text-[#25324A]">
          {typeof batch.pricePerKg === "number" &&
          Number.isFinite(batch.pricePerKg)
            ? `৳${formatNumber(batch.pricePerKg)}/kg`
            : "—"}
        </p>
        {batch._id && batch.status !== "cancelled" && (
          <Link
            href={`/batches/${batch._id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B65F45] underline-offset-4 hover:underline"
          >
            <Eye size={15} />
            View public page
          </Link>
        )}
      </div>
    </div>
  )
}

export default function AdminBatchesPage() {
  const router = useRouter()
  const [batches, setBatches] = useState<AdminBatch[]>([])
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
  const [districtFilter, setDistrictFilter] = useState("")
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

    async function loadBatches() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (debouncedSearch) params.set("search", debouncedSearch)
        if (statusFilter) params.set("status", statusFilter)
        if (districtFilter) params.set("district", districtFilter)

        const { data, pagination: pageInfo } = await adminFetch<AdminBatch[]>(
          `/api/admin/batches?${params.toString()}`
        )
        if (cancelled) return
        setBatches(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/batches")
          return
        }
        setBatches([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load harvest batches. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadBatches()
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch, statusFilter, districtFilter, reloadKey, router])

  const totalPages = pagination.totalPages

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <Package size={28} className="text-[#B65F45]" />
          Harvest Management
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Every harvest batch on the marketplace, including upcoming and
          completed ones. This page is read-only — batch status changes stay
          with the owning operator and the payment flow.
        </p>
      </div>

      {/* Search + filters */}
      <section
        aria-label="Search and filter batches"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_200px_220px]">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by crop or batch title..."
              aria-label="Search batches by crop or title"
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
              aria-label="Filter by status"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All statuses</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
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
              value={districtFilter}
              onChange={(event) => {
                setDistrictFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by district"
              className={`${inputClass} appearance-none pr-11 ${
                districtFilter ? "" : "text-[#9a9584]"
              }`}
            >
              <option value="">All districts</option>
              {districts.map((name) => (
                <option key={name} value={name}>
                  {name}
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
              <div className="h-5 w-20 rounded bg-[#25324A]/10" />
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
            Couldn&apos;t load batches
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
      ) : batches.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Package size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No batches found
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {debouncedSearch || statusFilter || districtFilter
              ? "No harvest batches match your search and filters. Try different keywords or filters."
              : "No harvest batches have been published yet."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "batch" : "batches"}{" "}
            found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {batches.map((batch) => (
              <BatchRow key={batch._id} batch={batch} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Batch pages"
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
