"use client"

import { useState } from "react"
import Link from "next/link"
import { CalendarDays, MapPin, Scale, Sprout, Tractor } from "lucide-react"

// One harvest batch as returned by GET /api/batches.
// Every field is optional so missing API data is handled safely.
// (Same shape used by the /batches page cards.)
export interface FeaturedBatch {
  _id?: string
  title?: string
  cropName?: string
  category?: string
  image?: string
  district?: string
  harvestDate?: string
  availableKg?: number
  pricePerKg?: number
  minOrderKg?: number
  status?: string
  farmName?: string
  operatorName?: string
}

// Same Express backend origin pattern used elsewhere in the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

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

// Visual style mirrors the cards on the /batches page.
export function BatchCard({ batch }: { batch: FeaturedBatch }) {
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
            loading="lazy"
            decoding="async"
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
