"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  PackageOpen,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sprout,
  Tractor,
} from "lucide-react"

import { Button } from "@/components/ui/button"

// Same Express backend origin pattern used by lib/auth-client.ts.
// Public batches need no token — this is a public browsing endpoint.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// All 64 districts of Bangladesh (same list as the registration page),
// used for the District filter dropdown.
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

// One harvest batch as returned by GET /api/batches.
// Every field is optional here because real API data must be handled
// safely even if a field is missing.
interface Batch {
  _id?: string
  title?: string
  cropName?: string
  category?: string
  image?: string
  district?: string
  harvestDate?: string
  availableKg?: number
  totalKg?: number
  pricePerKg?: number
  minOrderKg?: number
  status?: string
  farmName?: string
  operatorName?: string
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface CropOption {
  _id?: string
  name?: string
  category?: string
}

// The sort values the backend actually supports
// (GET /api/batches validates: newest | price-asc | price-desc).
// NOTE: harvest-date sorting is NOT supported by the backend yet.
const sortOptions = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
]

const PAGE_SIZE = 9

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

const labelClass = "text-sm font-semibold text-[#25324A]"

function parsePrice(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
    : "—"
}

function formatHarvestDate(value: string | undefined): string {
  if (!value) return "Date not available"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Date not available"
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

// Batch images may be absolute URLs or paths relative to the backend.
function getImageSrc(image: string | undefined): string | null {
  const value = image?.trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value
  return `${API_BASE_URL}/${value.replace(/^\//, "")}`
}

function getStatusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case "open":
      return "bg-emerald-50 text-emerald-700"
    case "dispatched":
      return "bg-amber-50 text-amber-700"
    case "delivered":
      return "bg-[#25324A] text-white"
    default:
      return "bg-[#F4F1EA] text-[#6b675c]"
  }
}

function BatchCard({ batch }: { batch: Batch }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(batch.image)
  const showImage = Boolean(imageSrc) && !imageError
  const farmOrOperator = batch.farmName?.trim() || batch.operatorName?.trim()
  const priceLabel =
    typeof batch.pricePerKg === "number" && Number.isFinite(batch.pricePerKg)
      ? `৳${formatNumber(batch.pricePerKg)}/kg`
      : "Price not available"
  const statusLabel = batch.status
    ? batch.status.charAt(0).toUpperCase() + batch.status.slice(1)
    : null

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm transition hover:shadow-md">
      {/* Image */}
      <div className="relative aspect-[16/10] overflow-hidden bg-[#F4F1EA]">
        {showImage ? (
          // Plain <img>: batch images can come from any domain, and the
          // project has no next.config image-domain settings.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc as string}
            alt={batch.title ?? batch.cropName ?? "Harvest batch"}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#B65F45]">
            <Sprout size={44} />
          </div>
        )}
        {statusLabel && batch.status && (
          <span
            className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${getStatusBadgeClass(batch.status)}`}
          >
            {statusLabel}
          </span>
        )}
        {batch.category && (
          <span className="absolute top-3 right-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#25324A] shadow-sm">
            {batch.category}
          </span>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 font-bold text-[#25324A]">
          {batch.title?.trim() || batch.cropName?.trim() || "Untitled harvest"}
        </h3>
        {batch.cropName && (
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#B65F45]">
            <Sprout size={15} />
            {batch.cropName}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-sm text-[#6b675c]">
          {farmOrOperator && (
            <div className="flex items-center gap-2">
              <Tractor size={15} className="shrink-0 text-[#25324A]" />
              <span className="truncate">{farmOrOperator}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <MapPin size={15} className="shrink-0 text-[#25324A]" />
            <span>{batch.district?.trim() || "District not specified"}</span>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays size={15} className="shrink-0 text-[#25324A]" />
            <span>Harvest: {formatHarvestDate(batch.harvestDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Scale size={15} className="shrink-0 text-[#25324A]" />
            <span>
              {formatNumber(batch.availableKg)} kg available · Min order{" "}
              {formatNumber(batch.minOrderKg)} kg
            </span>
          </div>
        </dl>

        <div className="mt-4 flex items-end justify-between border-t border-[#e8e2d8] pt-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#6b675c] uppercase">
              Price per kg
            </p>
            <p className="text-lg font-bold text-[#25324A]">{priceLabel}</p>
          </div>
        </div>

        {batch._id && (
          <Link
            href={`/batches/${batch._id}`}
            className="mt-4 block rounded-lg bg-[#25324A] py-2.5 text-center font-semibold text-white transition hover:bg-[#B65F45]"
          >
            View Details
          </Link>
        )}
      </div>
    </article>
  )
}

function BatchCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
      aria-hidden="true"
    >
      <div className="aspect-[16/10] animate-pulse bg-[#25324A]/10" />
      <div className="animate-pulse space-y-3 p-5">
        <div className="h-5 w-3/4 rounded bg-[#25324A]/10" />
        <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
        <div className="h-4 w-2/3 rounded bg-[#25324A]/10" />
        <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
        <div className="mt-5 h-10 rounded-lg bg-[#25324A]/10" />
      </div>
    </div>
  )
}

function BatchesPageContent() {
  // Homepage category cards link here with ?category=… — seed the
  // category filter from the URL so those links actually filter.
  // (Only the initial value is read; afterwards the filter is plain
  // local state, exactly as before.)
  const searchParams = useSearchParams()
  const initialCategory = searchParams.get("category") ?? ""

  // Filter inputs (search/price are typed freely, then debounced below)
  const [search, setSearch] = useState("")
  const [cropName, setCropName] = useState("")
  const [category, setCategory] = useState(initialCategory)
  const [district, setDistrict] = useState("")
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [sort, setSort] = useState("newest")

  // Debounced copies actually sent to the API (so typing does not
  // fire a request on every keystroke).
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [debouncedMinPrice, setDebouncedMinPrice] = useState("")
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState("")

  const [page, setPage] = useState(1)
  const [batches, setBatches] = useState<Batch[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  })
  const [crops, setCrops] = useState<CropOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  // Wait briefly after typing, then apply search/price filters
  // (and always go back to page 1 when filters change).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setDebouncedMinPrice(minPrice)
      setDebouncedMaxPrice(maxPrice)
      setPage(1)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [search, minPrice, maxPrice])

  // Load the real crop list once, for the Crop/Category dropdowns.
  // If it fails, the dropdowns simply stay on "All" — browsing still works.
  useEffect(() => {
    const controller = new AbortController()

    async function loadCrops() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/crops?limit=100`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as {
          success?: boolean
          data?: unknown
        } | null
        if (response.ok && json?.success === true && Array.isArray(json.data)) {
          setCrops(
            json.data.filter(
              (item): item is CropOption =>
                typeof item === "object" && item !== null
            )
          )
        }
      } catch {
        // Intentionally ignored: filter dropdowns are optional.
      }
    }

    loadCrops()
    return () => controller.abort()
  }, [])

  // Fetch batches from the backend whenever any filter/page changes.
  // Filtering happens on the server via query parameters — the backend
  // never returns the full list for us to filter locally.
  useEffect(() => {
    const controller = new AbortController()
    const parsedMinPrice = parsePrice(debouncedMinPrice)
    const parsedMaxPrice = parsePrice(debouncedMaxPrice)

    async function loadBatches() {
      if (
        parsedMinPrice !== undefined &&
        parsedMaxPrice !== undefined &&
        parsedMinPrice > parsedMaxPrice
      ) {
        setErrorMessage(
          "Minimum price cannot be greater than maximum price. Please adjust the price filters."
        )
        setBatches([])
        setPagination({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 })
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          page: String(page),
          sort,
        })
        if (debouncedSearch) params.set("search", debouncedSearch)
        if (cropName) params.set("cropName", cropName)
        if (category) params.set("category", category)
        if (district) params.set("district", district)
        if (parsedMinPrice !== undefined) {
          params.set("minPrice", String(parsedMinPrice))
        }
        if (parsedMaxPrice !== undefined) {
          params.set("maxPrice", String(parsedMaxPrice))
        }

        const response = await fetch(
          `${API_BASE_URL}/api/batches?${params.toString()}`,
          { signal: controller.signal }
        )
        const json = (await response.json().catch(() => null)) as {
          success?: boolean
          data?: unknown
          pagination?: Partial<Pagination>
        } | null

        if (!response.ok || !json || json.success !== true) {
          throw new Error("Batch request failed")
        }

        const list = Array.isArray(json.data)
          ? json.data.filter(
              (item): item is Batch => typeof item === "object" && item !== null
            )
          : []

        setBatches(list)
        setPagination({
          page:
            typeof json.pagination?.page === "number"
              ? json.pagination.page
              : page,
          limit:
            typeof json.pagination?.limit === "number"
              ? json.pagination.limit
              : PAGE_SIZE,
          total:
            typeof json.pagination?.total === "number"
              ? json.pagination.total
              : list.length,
          totalPages:
            typeof json.pagination?.totalPages === "number"
              ? json.pagination.totalPages
              : 0,
        })
      } catch (fetchError) {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return
        }
        setBatches([])
        setPagination({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 })
        setErrorMessage(
          "We couldn't load harvests right now. Please check your connection and try again."
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadBatches()
    return () => controller.abort()
  }, [
    page,
    sort,
    cropName,
    category,
    district,
    debouncedSearch,
    debouncedMinPrice,
    debouncedMaxPrice,
    reloadKey,
  ])

  const cropOptions = Array.from(
    new Set(
      crops
        .map((crop) => crop.name?.trim())
        .filter((name): name is string => Boolean(name))
    )
  ).sort((a, b) => a.localeCompare(b))

  const categoryOptions = Array.from(
    new Set(
      crops
        .map((crop) => crop.category?.trim())
        .filter((value): value is string => Boolean(value))
    )
  ).sort((a, b) => a.localeCompare(b))

  const hasActiveFilters =
    search.trim() !== "" ||
    cropName !== "" ||
    category !== "" ||
    district !== "" ||
    minPrice.trim() !== "" ||
    maxPrice.trim() !== ""

  function clearFilters() {
    setSearch("")
    setCropName("")
    setCategory("")
    setDistrict("")
    setMinPrice("")
    setMaxPrice("")
    setDebouncedSearch("")
    setDebouncedMinPrice("")
    setDebouncedMaxPrice("")
    setPage(1)
  }

  const totalPages = pagination.totalPages
  const showPagination = !isLoading && !errorMessage && totalPages > 1

  return (
    <main className="bg-[#F4F1EA]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {/* Page header */}
        <header className="max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[#B65F45] uppercase">
            <Sprout size={16} />
            KrishiHaat Harvest Marketplace
          </p>
          <h1 className="mt-3 text-3xl font-bold text-[#25324A] sm:text-4xl">
            Explore Fresh Harvests
          </h1>
          <p className="mt-3 leading-7 text-[#6b675c]">
            Pre-order fresh crops directly from verified farmers and farmer
            groups across Bangladesh — harvested to order, with no middlemen in
            between.
          </p>
        </header>

        {/* Search and filters */}
        <section
          aria-label="Search and filters"
          className="mt-8 rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-[#B65F45]" />
            <h2 className="font-bold text-[#25324A]">Find a harvest</h2>
          </div>

          <div className="mt-5 space-y-4">
            {/* Search */}
            <div className="space-y-2">
              <label htmlFor="batch-search" className={labelClass}>
                Search
              </label>
              <div className="relative">
                <Search
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
                />
                <input
                  id="batch-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by crop name or batch title..."
                  className={`${inputClass} pl-11`}
                />
              </div>
            </div>

            {/* Crop / category / district / sort */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-2">
                <label htmlFor="crop-filter" className={labelClass}>
                  Crop
                </label>
                <div className="relative">
                  <select
                    id="crop-filter"
                    value={cropName}
                    onChange={(event) => {
                      setCropName(event.target.value)
                      setPage(1)
                    }}
                    className={`${inputClass} appearance-none pr-11`}
                  >
                    <option value="">All crops</option>
                    {cropOptions.map((name) => (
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

              <div className="space-y-2">
                <label htmlFor="category-filter" className={labelClass}>
                  Category
                </label>
                <div className="relative">
                  <select
                    id="category-filter"
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value)
                      setPage(1)
                    }}
                    className={`${inputClass} appearance-none pr-11`}
                  >
                    <option value="">All categories</option>
                    {/* Seeded from ?category=… (homepage links) — show it
                        even before the crops list finishes loading. */}
                    {category && !categoryOptions.includes(category) && (
                      <option value={category}>{category}</option>
                    )}
                    {categoryOptions.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="district-filter" className={labelClass}>
                  District
                </label>
                <div className="relative">
                  <select
                    id="district-filter"
                    value={district}
                    onChange={(event) => {
                      setDistrict(event.target.value)
                      setPage(1)
                    }}
                    className={`${inputClass} appearance-none pr-11`}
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

              <div className="space-y-2">
                <label htmlFor="sort-filter" className={labelClass}>
                  Sort by
                </label>
                <div className="relative">
                  <select
                    id="sort-filter"
                    value={sort}
                    onChange={(event) => {
                      setSort(event.target.value)
                      setPage(1)
                    }}
                    className={`${inputClass} appearance-none pr-11`}
                  >
                    {sortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
                  />
                </div>
              </div>
            </div>

            {/* Price range + clear */}
            <div className="flex flex-wrap items-end gap-4">
              <div className="grid flex-1 grid-cols-2 gap-4 sm:max-w-md">
                <div className="space-y-2">
                  <label htmlFor="min-price" className={labelClass}>
                    Min price (৳/kg)
                  </label>
                  <input
                    id="min-price"
                    type="number"
                    min="0"
                    step="any"
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    placeholder="No minimum"
                    className={inputClass}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="max-price" className={labelClass}>
                    Max price (৳/kg)
                  </label>
                  <input
                    id="max-price"
                    type="number"
                    min="0"
                    step="any"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="No maximum"
                    className={inputClass}
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] px-4 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
                >
                  <RotateCcw size={16} />
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Results */}
        {isLoading ? (
          <section aria-label="Loading harvests" className="mt-8">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <BatchCardSkeleton key={index} />
              ))}
            </div>
          </section>
        ) : errorMessage ? (
          <section
            className="mt-8 flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-14 text-center shadow-sm"
            role="alert"
          >
            <span className="rounded-full bg-red-50 p-4 text-red-600">
              <AlertCircle size={32} />
            </span>
            <h2 className="mt-5 text-lg font-bold text-[#25324A]">
              Couldn&apos;t load harvests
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
          </section>
        ) : batches.length === 0 ? (
          <section className="mt-8 flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
            <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
              <PackageOpen size={32} />
            </span>
            <h2 className="mt-5 text-lg font-bold text-[#25324A]">
              No harvests found
            </h2>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              {hasActiveFilters
                ? "No batches match your search and filters. Try different keywords or clear the filters to see all available harvests."
                : "There are no fresh harvests available to pre-order right now. Please check back soon after farmers publish new batches."}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                size="lg"
                onClick={clearFilters}
                className="mt-6 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
              >
                <RotateCcw size={17} />
                Clear filters
              </Button>
            )}
          </section>
        ) : (
          <>
            <p className="mt-8 text-sm text-[#6b675c]" aria-live="polite">
              {pagination.total}{" "}
              {pagination.total === 1 ? "harvest" : "harvests"} found
            </p>
            <section
              aria-label="Available harvest batches"
              className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {batches.map((batch, index) => (
                <BatchCard
                  key={batch._id ?? `${batch.title ?? "batch"}-${index}`}
                  batch={batch}
                />
              ))}
            </section>
          </>
        )}

        {/* Pagination (values come from the backend response) */}
        {showPagination && (
          <nav
            aria-label="Batch pages"
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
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
              disabled={page >= totalPages || isLoading}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
              <ChevronRight size={17} />
            </button>
          </nav>
        )}
      </div>
    </main>
  )
}

// useSearchParams needs a Suspense boundary during prerendering.
export default function BatchesPage() {
  return (
    <Suspense
      fallback={
        <main className="bg-[#F4F1EA]">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
              aria-hidden="true"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <BatchCardSkeleton key={index} />
              ))}
            </div>
          </div>
        </main>
      }
    >
      <BatchesPageContent />
    </Suspense>
  )
}
