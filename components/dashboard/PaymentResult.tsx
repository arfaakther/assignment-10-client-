"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  LoaderCircle,
  RotateCcw,
  SearchX,
  Sprout,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  BuyerApiError,
  buyerFetch,
  isValidGatewayUrl,
  type BuyerOrder,
} from "@/lib/buyer-api"
import { useToast } from "@/lib/toast"

// Shared building blocks for the SSLCommerz result pages
// (success / failed / cancelled). Payment truth ALWAYS comes from
// the backend order record fetched here — never from URL parameters.

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

export type PaymentOrderLoadState =
  "loading" | "ready" | "invalid" | "not-found" | "error"

// Fetch the order named by ?orderId=... for a result page.
// Missing/malformed ids never reach the API; 404 and 403 both map to
// "not-found" (the backend returns 404 for other buyers' orders, so
// existence is never leaked); 401 redirects to login with a callback
// back to this result page.
export function usePaymentOrder(orderId: string | null): {
  order: BuyerOrder | null
  loadState: PaymentOrderLoadState
  refetch: () => void
} {
  const router = useRouter()
  const pathname = usePathname()
  const isValidId = orderId !== null && OBJECT_ID_PATTERN.test(orderId)

  const [loadState, setLoadState] = useState<PaymentOrderLoadState>(
    isValidId ? "loading" : "invalid"
  )
  const [order, setOrder] = useState<BuyerOrder | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const refetch = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  useEffect(() => {
    if (!orderId || !isValidId) return

    let cancelled = false

    async function loadOrder() {
      setLoadState("loading")
      try {
        const { data } = await buyerFetch<BuyerOrder>(
          `/api/orders/${encodeURIComponent(orderId as string)}`
        )
        if (cancelled) return
        setOrder(data)
        setLoadState("ready")
      } catch (error) {
        if (cancelled) return
        if (error instanceof BuyerApiError && error.status === 401) {
          const callback = `${pathname ?? "/dashboard/user/payments/success"}?orderId=${orderId}`
          router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
          return
        }
        setOrder(null)
        setLoadState(
          error instanceof BuyerApiError &&
            (error.status === 404 || error.status === 403)
            ? "not-found"
            : error instanceof BuyerApiError && error.status === 400
              ? "invalid"
              : "error"
        )
      }
    }

    loadOrder()
    return () => {
      cancelled = true
    }
  }, [orderId, isValidId, pathname, reloadKey, router])

  return { order, loadState, refetch }
}

// Backend-driven retry eligibility (mirrors the backend guards):
// order still awaiting payment, unpaid/failed, and no live payment
// attempt claim (tranId) already in progress.
export function isRetryEligible(order: BuyerOrder | null): boolean {
  return Boolean(
    order &&
    order.status === "pending_payment" &&
    (order.paymentStatus === "unpaid" || order.paymentStatus === "failed") &&
    !order.tranId
  )
}

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
    : "—"
}

function formatAmount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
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

export function prettyPaymentStatus(status: string | undefined): string {
  if (!status) return "—"
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

export function orderStatusBadgeClass(status: string | undefined): string {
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

export function paymentStatusBadgeClass(status: string | undefined): string {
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

// ---------------------------------------------------------------------------
// Card shell + loading/error states
// ---------------------------------------------------------------------------

export type ResultVariant =
  "success" | "failed" | "cancelled" | "processing" | "refund"

const variantClasses: Record<ResultVariant, string> = {
  success: "bg-emerald-50 text-emerald-600",
  failed: "bg-red-50 text-red-600",
  cancelled: "bg-amber-50 text-amber-600",
  processing: "bg-amber-50 text-amber-600",
  refund: "bg-amber-50 text-amber-600",
}

export function PaymentResultCard({
  variant,
  icon: Icon,
  title,
  message,
  children,
}: {
  variant: ResultVariant
  icon: LucideIcon
  title: string
  message: string
  children?: React.ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-[#e8e2d8] bg-white shadow-sm">
      <div className="flex flex-col items-center px-6 pt-12 pb-8 text-center sm:px-10">
        <span className={`rounded-full p-5 ${variantClasses[variant]}`}>
          <Icon size={44} />
        </span>
        <h1 className="mt-6 text-3xl font-bold text-[#25324A]">{title}</h1>
        <p className="mt-3 max-w-lg leading-7 text-[#6b675c]">{message}</p>
      </div>
      {children}
    </div>
  )
}

// Order summary rows shown on all three result pages (real API fields only).
export function OrderSummary({ order }: { order: BuyerOrder }) {
  const batchTitle =
    order.batchTitle?.trim() ||
    order.cropName?.trim() ||
    order.batchInfo?.title?.trim() ||
    "Harvest order"

  return (
    <div className="px-6 pb-8 sm:px-10">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${orderStatusBadgeClass(order.status)}`}
        >
          Order: {prettyPaymentStatus(order.status)}
        </span>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${paymentStatusBadgeClass(order.paymentStatus)}`}
        >
          Payment: {prettyPaymentStatus(order.paymentStatus)}
        </span>
      </div>

      <dl className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
        <div className="rounded-xl bg-[#F4F1EA] p-4">
          <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
            Order ID
          </dt>
          <dd className="mt-1 font-mono text-sm font-semibold break-all text-[#25324A]">
            {order._id}
          </dd>
        </div>
        <div className="rounded-xl bg-[#F4F1EA] p-4">
          <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
            Batch / Crop
          </dt>
          <dd className="mt-1 font-semibold break-words text-[#25324A]">
            {batchTitle}
            {order.cropName && (
              <span className="font-normal text-[#6b675c]">
                {" "}
                · {order.cropName}
              </span>
            )}
          </dd>
        </div>
        <div className="rounded-xl bg-[#F4F1EA] p-4">
          <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
            Quantity
          </dt>
          <dd className="mt-1 font-semibold text-[#25324A]">
            {formatNumber(order.quantityKg)} kg
          </dd>
        </div>
        <div className="rounded-xl bg-[#F4F1EA] p-4">
          <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
            Total amount
          </dt>
          <dd className="mt-1 font-semibold text-[#25324A]">
            ৳{formatAmount(order.totalAmount)}
          </dd>
        </div>
        <div className="rounded-xl bg-[#F4F1EA] p-4">
          <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
            Order date
          </dt>
          <dd className="mt-1 font-semibold text-[#25324A]">
            {formatDate(order.createdAt)}
          </dd>
        </div>
        {order.tranId && (
          <div className="rounded-xl bg-[#F4F1EA] p-4">
            <dt className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
              Transaction ID
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold break-all text-[#25324A]">
              {order.tranId}
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}

// Standard action row used by the result pages.
export function ResultActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 px-6 pb-10 sm:px-10">
      {children}
    </div>
  )
}

export function PrimaryLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
    >
      {children}
    </Link>
  )
}

export function SecondaryLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-5 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
    >
      {children}
    </Link>
  )
}

// ---------------------------------------------------------------------------
// Retry payment (reuses POST /api/payments/retry; never creates an order)
// ---------------------------------------------------------------------------

export function RetryPaymentButton({ orderId }: { orderId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryError, setRetryError] = useState("")

  async function handleRetry() {
    if (isRetrying) return
    setIsRetrying(true)
    setRetryError("")
    try {
      const { data } = await buyerFetch<{ gatewayUrl?: string }>(
        "/api/payments/retry",
        { method: "POST", body: { orderId } }
      )
      if (!isValidGatewayUrl(data.gatewayUrl)) {
        const message =
          "Payment could not be started. Your order is still unpaid — please try again in a moment."
        setRetryError(message)
        toast.error(message)
        return
      }
      window.location.href = data.gatewayUrl
    } catch (error) {
      if (error instanceof BuyerApiError && error.status === 401) {
        const callback = `${pathname ?? "/dashboard/user/orders"}`
        router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
        return
      }
      const message =
        error instanceof BuyerApiError && error.status === 409
          ? "A payment attempt is already in progress for this order. Please wait a moment and refresh."
          : error instanceof BuyerApiError
            ? error.message
            : "Payment could not be started. Your order is still unpaid — please try again."
      setRetryError(message)
      toast.error(message)
    } finally {
      setIsRetrying(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-center gap-2">
      <Button
        type="button"
        size="lg"
        onClick={handleRetry}
        disabled={isRetrying}
        className="h-11 bg-[#B65F45] px-6 font-semibold text-white hover:bg-[#25324A]"
      >
        {isRetrying ? (
          <>
            <LoaderCircle className="animate-spin" />
            Redirecting to payment...
          </>
        ) : (
          <>
            <RotateCcw size={17} />
            Retry Payment
          </>
        )}
      </Button>
      {retryError && (
        <span
          className="max-w-sm text-center text-sm text-red-600"
          role="alert"
        >
          {retryError}
        </span>
      )}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Loading + problem states
// ---------------------------------------------------------------------------

export function PaymentResultSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-3xl border border-[#e8e2d8] bg-white shadow-sm"
      aria-hidden="true"
    >
      <div className="flex animate-pulse flex-col items-center px-6 pt-12 pb-8">
        <div className="h-20 w-20 rounded-full bg-[#25324A]/10" />
        <div className="mt-6 h-8 w-64 max-w-full rounded bg-[#25324A]/10" />
        <div className="mt-3 h-4 w-96 max-w-full rounded bg-[#25324A]/10" />
      </div>
      <div className="mx-auto grid max-w-2xl animate-pulse gap-3 px-6 pb-10 sm:grid-cols-2 sm:px-10">
        <div className="h-16 rounded-xl bg-[#25324A]/10" />
        <div className="h-16 rounded-xl bg-[#25324A]/10" />
        <div className="h-16 rounded-xl bg-[#25324A]/10" />
        <div className="h-16 rounded-xl bg-[#25324A]/10" />
      </div>
    </div>
  )
}

export function PaymentResultProblem({
  loadState,
  onRetry,
}: {
  loadState: PaymentOrderLoadState
  onRetry: () => void
}) {
  const errorContent = {
    icon: AlertCircle,
    title: "Couldn't load your payment result",
    message:
      "We couldn't load your order status right now. Please check your connection and try again — your payment state is decided by the server, not this page.",
  }
  const content =
    loadState === "invalid"
      ? {
          icon: SearchX,
          title: "Invalid order link",
          message:
            "This payment result link doesn't look valid. Please go back to My Orders and open the order from there.",
        }
      : loadState === "not-found"
        ? {
            icon: SearchX,
            title: "Order not found",
            message:
              "This order could not be found. It may no longer exist — please check My Orders for your other pre-orders.",
          }
        : errorContent

  const Icon = content.icon

  return (
    <PaymentResultCard
      variant="failed"
      icon={Icon}
      title={content.title}
      message={content.message}
    >
      <ResultActions>
        <PrimaryLink href="/dashboard/user/orders">
          <ArrowLeft size={17} />
          Go to My Orders
        </PrimaryLink>
        {loadState === "error" && (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={onRetry}
            className="h-11 px-5 font-semibold text-[#25324A]"
          >
            <RotateCcw size={17} />
            Try again
          </Button>
        )}
        <SecondaryLink href="/batches">
          <Sprout size={18} />
          Browse Harvests
        </SecondaryLink>
      </ResultActions>
    </PaymentResultCard>
  )
}
