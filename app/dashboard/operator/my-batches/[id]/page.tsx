"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  ClipboardList,
  RotateCcw,
  SearchX,
  ShieldAlert,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { BatchForm } from "@/components/dashboard/BatchForm"
import type { BatchFormInitialValues } from "@/components/dashboard/BatchForm"
import { useSession } from "@/lib/auth-client"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

// Shape of GET /api/batches/:id (public detail; cancelled batches 404).
interface BatchDetail {
  _id?: string
  cropId?: string
  title?: string
  description?: string
  image?: string
  district?: string
  harvestDate?: string
  totalKg?: number
  availableKg?: number
  reservedKg?: number
  pricePerKg?: number
  minOrderKg?: number
  deliveryCharge?: number
  status?: string
  operatorId?: string
}

function toDateInputValue(value: string | undefined): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  // Stored dates are calendar dates; slice the ISO (UTC) day so the
  // prefilled value matches what was originally submitted.
  return date.toISOString().slice(0, 10)
}

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

// Edit Harvest Batch — /dashboard/operator/my-batches/[id].
// Loads the batch, then renders the shared BatchForm prefilled.
// Only OPEN batches owned by the signed-in operator can be edited;
// the backend re-enforces ownership/status/sold-quantity on PATCH.
export default function EditHarvestBatchPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const isValidId = OBJECT_ID_PATTERN.test(id)
  const { data: sessionData, isPending: isSessionPending } = useSession()
  const user = sessionData?.user ?? null

  const [batch, setBatch] = useState<BatchDetail | null>(null)
  const [isLoading, setIsLoading] = useState(isValidId)
  const [loadError, setLoadError] = useState("")
  const [isNotFound, setIsNotFound] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!isValidId) return
    const controller = new AbortController()

    async function loadBatch() {
      setIsLoading(true)
      setLoadError("")
      setIsNotFound(false)
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/batches/${encodeURIComponent(id)}`,
          { signal: controller.signal }
        )
        const json = (await response.json().catch(() => null)) as {
          success?: boolean
          message?: string
          data?: BatchDetail
        } | null

        if (response.status === 404) {
          // Unknown id — or a cancelled batch (hidden publicly).
          setIsNotFound(true)
          return
        }
        if (
          !response.ok ||
          !json ||
          json.success !== true ||
          !json.data
        ) {
          throw new Error("Batch request failed")
        }
        setBatch(json.data)
      } catch (fetchError) {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return
        }
        setLoadError(
          "We couldn't load this batch right now. Please check your connection and try again."
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadBatch()
    return () => controller.abort()
  }, [id, isValidId, reloadKey])

  // Ownership: the public detail includes operatorId; compare with the
  // signed-in operator. The backend PATCH is the real guard (403), this
  // just avoids pre-filling someone else's batch in the form.
  const isNotOwner =
    Boolean(batch) &&
    !isSessionPending &&
    Boolean(user?.id) &&
    String(batch?.operatorId ?? "") !== String(user?.id ?? "")

  const isOpen = batch?.status === "open"

  const initialValues: BatchFormInitialValues | null =
    batch && isOpen && !isNotOwner
      ? {
          cropId:
            typeof batch.cropId === "string" ? batch.cropId : "",
          title: batch.title ?? "",
          description: batch.description ?? "",
          image: batch.image ?? "",
          district: batch.district ?? "",
          harvestDate: toDateInputValue(batch.harvestDate),
          totalKg: typeof batch.totalKg === "number" ? batch.totalKg : 0,
          minOrderKg:
            typeof batch.minOrderKg === "number" ? batch.minOrderKg : 0,
          pricePerKg:
            typeof batch.pricePerKg === "number" ? batch.pricePerKg : 0,
          deliveryCharge:
            typeof batch.deliveryCharge === "number"
              ? batch.deliveryCharge
              : 0,
        }
      : null

  const soldKg =
    typeof batch?.totalKg === "number" &&
    typeof batch?.availableKg === "number"
      ? Math.max(0, batch.totalKg - batch.availableKg)
      : 0
  const reservedKg =
    typeof batch?.reservedKg === "number" ? batch.reservedKg : 0

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/operator/batches"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B65F45] underline-offset-4 hover:underline"
      >
        <ArrowLeft size={16} />
        Back to My Batches
      </Link>

      {isLoading || isSessionPending ? (
        <div className="mx-auto w-full max-w-4xl animate-pulse space-y-6" aria-hidden="true">
          <div className="h-10 w-72 rounded bg-[#25324A]/10" />
          <div className="h-64 rounded-2xl bg-[#25324A]/10" />
          <div className="h-48 rounded-2xl bg-[#25324A]/10" />
        </div>
      ) : !isValidId || isNotFound || !batch ? (
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <SearchX size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            {loadError ? "Couldn't load this batch" : "Batch not found"}
          </h1>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            {loadError ||
              "This harvest batch doesn't exist, or it is cancelled. Cancelled batches stay hidden and cannot be edited."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard/operator/batches"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <ArrowLeft size={17} />
              Back to My Batches
            </Link>
            {loadError && (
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
      ) : isNotOwner ? (
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center rounded-2xl border border-amber-200 bg-white px-6 py-14 text-center shadow-sm" role="alert">
          <span className="inline-flex rounded-full bg-amber-50 p-4 text-amber-600">
            <ShieldAlert size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            This isn&apos;t your batch
          </h1>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            You can only edit harvest batches published by your own operator
            account. The server also blocks edits to other operators&apos;
            batches.
          </p>
          <Link
            href="/dashboard/operator/batches"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <ArrowLeft size={17} />
            Back to My Batches
          </Link>
        </div>
      ) : !isOpen ? (
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Ban size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            This batch can no longer be edited
          </h1>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            <span className="font-semibold text-[#25324A]">
              {batch.title?.trim() || "This harvest"}
            </span>{" "}
            is currently{" "}
            <span className="font-semibold text-[#25324A]">
              {prettyStatus(batch.status)}
            </span>
            . Only open batches can be edited — dispatched, delivered and
            cancelled batches are locked.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/dashboard/operator/orders?batchId=${encodeURIComponent(id)}`}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <ClipboardList size={17} />
              View Orders
            </Link>
            <Link
              href="/dashboard/operator/batches"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-5 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
            >
              <ArrowLeft size={17} />
              Back to My Batches
            </Link>
          </div>
        </div>
      ) : initialValues ? (
        <BatchForm
          mode="edit"
          batchId={id}
          initialValues={initialValues}
          soldKg={soldKg}
          reservedKg={reservedKg}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-2xl items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>
            We couldn&apos;t prepare the edit form for this batch. Please go
            back to My Batches and try again.
          </p>
        </div>
      )}
    </div>
  )
}
