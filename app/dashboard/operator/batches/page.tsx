"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Eye,
  LoaderCircle,
  MapPin,
  PackageCheck,
  PackagePlus,
  Pencil,
  RotateCcw,
  Scale,
  Sprout,
  Tractor,
  Trash2,
  Truck,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { getAuthToken } from "@/lib/auth-client"
import {
  OperatorSalesApiError,
  operatorSalesFetch,
} from "@/lib/operator-sales-api"
import { useToast } from "@/lib/toast"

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

// Batch management actions handled in this page (with confirmation).
type BatchActionType = "delete" | "dispatch" | "deliver" | "cancel"

interface PendingBatchAction {
  type: BatchActionType
  batch: MyBatch
}

const actionButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3 text-xs font-semibold whitespace-nowrap text-[#25324A] transition hover:bg-[#F4F1EA] disabled:cursor-not-allowed disabled:opacity-50"

const dangerButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"

function BatchRow({
  batch,
  busy,
  onAction,
}: {
  batch: MyBatch
  busy: boolean
  onAction: (type: BatchActionType, batch: MyBatch) => void
}) {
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
            {isValidNumber(batch.totalKg) &&
              isValidNumber(batch.availableKg) &&
              ` · ${formatNumber(batch.totalKg - batch.availableKg)} kg sold`}
          </span>
        </div>
      </div>

      {/* Price + actions */}
      <div className="flex flex-col gap-3 sm:items-end">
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

        {batch._id && (
          <div className="flex flex-wrap gap-1.5 sm:justify-end">
            {batch.status === "open" && (
              <Link
                href={`/dashboard/operator/my-batches/${batch._id}`}
                className={actionButtonClass}
              >
                <Pencil size={14} />
                Edit
              </Link>
            )}
            <Link
              href={`/dashboard/operator/orders?batchId=${encodeURIComponent(batch._id)}`}
              className={actionButtonClass}
            >
              <ClipboardList size={14} />
              View Orders
            </Link>
            {batch.status === "open" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction("dispatch", batch)}
                className={actionButtonClass}
              >
                <Truck size={14} />
                Mark Dispatched
              </button>
            )}
            {batch.status === "dispatched" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction("deliver", batch)}
                className={actionButtonClass}
              >
                <PackageCheck size={14} />
                Mark Delivered
              </button>
            )}
            {batch.status === "open" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction("cancel", batch)}
                className={dangerButtonClass}
              >
                <Ban size={14} />
                Cancel Batch
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction("delete", batch)}
              className={dangerButtonClass}
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function OperatorBatchesPage() {
  const router = useRouter()
  const toast = useToast()
  const [batches, setBatches] = useState<MyBatch[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  // Edit/Delete/status management: confirmation modal + result banners.
  // The backend is authoritative (ownership, open-only edits, delete
  // blocked when orders exist, cancel blocked with paid orders) — a
  // failed call keeps the modal open with the server's message and the
  // list is only refreshed after a confirmed success.
  const [pendingAction, setPendingAction] =
    useState<PendingBatchAction | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState("")
  const [actionSuccess, setActionSuccess] = useState("")

  function openAction(type: BatchActionType, batch: MyBatch) {
    setConfirmError("")
    setActionSuccess("")
    setPendingAction({ type, batch })
  }

  async function confirmPendingAction() {
    if (!pendingAction || isConfirming) return
    const { type, batch } = pendingAction
    const batchId = batch._id
    if (!batchId) return

    setIsConfirming(true)
    setConfirmError("")
    try {
      if (type === "delete") {
        await operatorSalesFetch<{ id: string }>(
          `/api/batches/${encodeURIComponent(batchId)}`,
          { method: "DELETE" }
        )
      } else {
        const nextStatus =
          type === "dispatch"
            ? "dispatched"
            : type === "deliver"
              ? "delivered"
              : "cancelled"
        await operatorSalesFetch<unknown>(
          `/api/batches/${encodeURIComponent(batchId)}`,
          { method: "PATCH", body: { status: nextStatus } }
        )
      }

      const label =
        batch.title?.trim() || batch.cropName?.trim() || "Harvest batch"
      setPendingAction(null)
      const successText =
        type === "delete"
          ? `"${label}" was permanently deleted.`
          : type === "dispatch"
            ? `"${label}" is now marked as dispatched.`
            : type === "deliver"
              ? `"${label}" is now marked as delivered.`
              : `"${label}" was cancelled and is now hidden from the marketplace.`
      setActionSuccess(successText)
      toast.success(successText)
      // Refresh from the server (never just remove/edit locally).
      setReloadKey((key) => key + 1)
    } catch (error) {
      if (error instanceof OperatorSalesApiError && error.status === 401) {
        router.replace(
          "/login?callbackURL=/dashboard/operator/batches"
        )
        return
      }
      // Backend rejection (e.g. batch has orders / paid orders, invalid
      // transition, not owner): show its message, keep the modal open,
      // and do NOT touch the list or claim success.
      const message =
        error instanceof OperatorSalesApiError
          ? error.message
          : "Something went wrong. Please try again."
      setConfirmError(message)
      toast.error(message)
    } finally {
      setIsConfirming(false)
    }
  }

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

      {actionSuccess && (
        <div
          className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          role="status"
        >
          <CircleCheck size={18} className="mt-0.5 shrink-0" />
          <p>{actionSuccess}</p>
        </div>
      )}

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
              busy={
                isConfirming && pendingAction?.batch._id === batch._id
              }
              onAction={openAction}
            />
          ))}
        </div>
      )}

      {/* Delete / status-transition confirmation (same modal pattern as
          the admin crops page). Only valid actions for the batch's
          current status are offered on the row itself. */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#25324A]/60 p-4"
          onClick={() => {
            if (!isConfirming) setPendingAction(null)
          }}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="batch-action-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="batch-action-title"
              className="text-lg font-bold text-[#25324A]"
            >
              {pendingAction.type === "delete"
                ? "Delete this batch?"
                : pendingAction.type === "dispatch"
                  ? "Mark as dispatched?"
                  : pendingAction.type === "deliver"
                    ? "Mark as delivered?"
                    : "Cancel this batch?"}
            </h2>
            <p className="mt-3 leading-6 text-[#6b675c]">
              {pendingAction.type === "delete" ? (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.batch.title?.trim() ||
                      pendingAction.batch.cropName?.trim() ||
                      "This harvest batch"}
                  </span>{" "}
                  will be permanently deleted. This cannot be undone. The
                  server only allows deletion when the batch has no
                  orders — if buyers have already ordered from it, the
                  deletion will be blocked and you&apos;ll see why here.
                </>
              ) : pendingAction.type === "dispatch" ? (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.batch.title?.trim() ||
                      pendingAction.batch.cropName?.trim() ||
                      "This harvest batch"}
                  </span>{" "}
                  will move from Open to Dispatched. Buyers will no longer
                  be able to place new orders on it, and the batch can
                  then be marked as delivered.
                </>
              ) : pendingAction.type === "deliver" ? (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.batch.title?.trim() ||
                      pendingAction.batch.cropName?.trim() ||
                      "This harvest batch"}
                  </span>{" "}
                  will move from Dispatched to Delivered. This is final —
                  delivered batches can&apos;t be changed again.
                </>
              ) : (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.batch.title?.trim() ||
                      pendingAction.batch.cropName?.trim() ||
                      "This harvest batch"}
                  </span>{" "}
                  will be cancelled and hidden from the public marketplace.
                  Any orders that were already paid may become{" "}
                  <span className="font-semibold text-[#25324A]">
                    refund_pending
                  </span>{" "}
                  and need to be refunded through the payment flow — the
                  server blocks cancelling a batch with paid orders until
                  they are refunded first.
                </>
              )}
            </p>

            {confirmError && (
              <p className="mt-4 text-sm text-red-600" role="alert">
                {confirmError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={isConfirming}
                className="h-11 rounded-lg border border-[#d8d2c4] px-4 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA] disabled:opacity-50"
              >
                Keep Batch
              </button>
              <button
                type="button"
                onClick={confirmPendingAction}
                disabled={isConfirming}
                className={`inline-flex h-11 items-center gap-2 rounded-lg px-4 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  pendingAction.type === "delete" ||
                  pendingAction.type === "cancel"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#25324A] hover:bg-[#B65F45]"
                }`}
              >
                {isConfirming ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" />
                    Working...
                  </>
                ) : pendingAction.type === "delete" ? (
                  "Delete Batch"
                ) : pendingAction.type === "dispatch" ? (
                  "Mark Dispatched"
                ) : pendingAction.type === "deliver" ? (
                  "Mark Delivered"
                ) : (
                  "Cancel Batch"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
