"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Eye,
  MapPin,
  PackagePlus,
  RotateCcw,
  Scale,
  Sprout,
  Tractor,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { getAuthToken } from "@/lib/auth-client"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// One of the operator's own batches, from GET /api/batches/operator/mine.
interface MyBatch {
  _id?: string
  title?: string
  cropName?: string
  category?: string
  image?: string
  district?: string
  harvestDate?: string
  totalKg?: number
  availableKg?: number
  pricePerKg?: number
  minOrderKg?: number
  status?: string
}

function isValidNumber(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function formatNumber(value: number | undefined): string {
  return isValidNumber(value) ? value.toLocaleString("en-US") : "—"
}

function formatHarvestDate(value: string | undefined): string {
  if (!value) return "Not set"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Not set"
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

function getStatusBadgeClass(status: string): string {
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

function BatchRow({ batch }: { batch: MyBatch }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(batch.image)
  const statusLabel = batch.status
    ? batch.status.charAt(0).toUpperCase() + batch.status.slice(1)
    : null

  return (
    <div className="flex flex-col gap-4 p-5 transition hover:bg-[#F4F1EA]/60 sm:flex-row sm:items-center">
      {/* Thumbnail */}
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

      {/* Main info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-[#25324A]">
            {batch.title?.trim() ||
              batch.cropName?.trim() ||
              "Untitled harvest"}
          </h3>
          {statusLabel && batch.status && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(batch.status)}`}
            >
              {statusLabel}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#6b675c]">
          {batch.cropName?.trim() || "Crop not specified"}
          {batch.category && ` · ${batch.category}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#6b675c]">
          <span className="flex items-center gap-1.5">
            <MapPin size={14} className="text-[#25324A]" />
            {batch.district?.trim() || "Not specified"}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} className="text-[#25324A]" />
            {formatHarvestDate(batch.harvestDate)}
          </span>
          <span className="flex items-center gap-1.5">
            <Scale size={14} className="text-[#25324A]" />
            {formatNumber(batch.availableKg)} / {formatNumber(batch.totalKg)} kg
          </span>
        </div>
      </div>

      {/* Price + public view link */}
      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
        <p className="font-bold text-[#25324A]">
          {isValidNumber(batch.pricePerKg)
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

export default function OperatorBatchesPage() {
  const [batches, setBatches] = useState<MyBatch[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadMyBatches() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        // Operator endpoints require the Better Auth JWT (Bearer token),
        // minted from the session cookie by the existing helper.
        const { data: tokenData, error: tokenError } = await getAuthToken()
        if (tokenError || !tokenData?.token) {
          throw new Error("No valid session token")
        }

        const response = await fetch(
          `${API_BASE_URL}/api/batches/operator/mine?page=1&limit=20`,
          {
            headers: { Authorization: `Bearer ${tokenData.token}` },
            signal: controller.signal,
          }
        )
        const json = (await response.json().catch(() => null)) as {
          success?: boolean
          data?: unknown
        } | null

        if (
          !response.ok ||
          !json ||
          json.success !== true ||
          !Array.isArray(json.data)
        ) {
          throw new Error("Operator batches request failed")
        }

        setBatches(
          json.data.filter(
            (item): item is MyBatch => typeof item === "object" && item !== null
          )
        )
      } catch (fetchError) {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return
        }
        setBatches([])
        setErrorMessage(
          "We couldn't load your batches right now. Please check your connection and try again."
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadMyBatches()
    return () => controller.abort()
  }, [reloadKey])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
            <Sprout size={26} className="text-[#B65F45]" />
            My Batches
          </h1>
          <p className="mt-2 max-w-xl leading-6 text-[#6b675c]">
            Harvest batches you have published, newest first. Cancelled batches
            are hidden from the public marketplace.
          </p>
        </div>
        <Link
          href="/dashboard/operator/batches/new"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
        >
          <PackagePlus size={18} />
          Add New Harvest
        </Link>
      </div>

      {/* List states */}
      {isLoading ? (
        <div
          className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
          aria-hidden="true"
        >
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-4 border-b border-[#e8e2d8] p-5 last:border-b-0"
            >
              <div className="h-16 w-20 rounded-xl bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-1/2 rounded bg-[#25324A]/10" />
                <div className="h-4 w-2/3 rounded bg-[#25324A]/10" />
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
            Couldn&apos;t load your batches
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
        <div className="flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Tractor size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No harvests yet
          </h2>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            You haven&apos;t published any harvest batches. Create your first
            one and it will appear here and on the public marketplace.
          </p>
          <Link
            href="/dashboard/operator/batches/new"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <PackagePlus size={18} />
            Add New Harvest
            <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
          {batches.map((batch, index) => (
            <BatchRow
              key={batch._id ?? `${batch.title ?? "batch"}-${index}`}
              batch={batch}
            />
          ))}
        </div>
      )}
    </div>
  )
}
