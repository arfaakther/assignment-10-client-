"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Info,
  LoaderCircle,
  MapPin,
  PackageCheck,
  Phone,
  RotateCcw,
  SearchX,
  ShoppingBag,
  Sprout,
  Tractor,
  Truck,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  BuyerApiError,
  buyerFetch,
  isValidGatewayUrl,
  type BuyerOrder,
} from "@/lib/buyer-api"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

type LoadState = "loading" | "ready" | "invalid" | "not-found" | "error"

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

function getImageSrc(image: string | undefined): string | null {
  const value = image?.trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value
  return `${API_BASE_URL}/${value.replace(/^\//, "")}`
}

function prettyStatus(status: string | undefined): string {
  if (!status) return "—"
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function orderStatusBadgeClass(status: string | undefined): string {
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

function paymentStatusBadgeClass(status: string | undefined): string {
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

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-[#F4F1EA] p-4">
      <span className="rounded-lg bg-white p-2 text-[#B65F45] shadow-sm">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
          {label}
        </p>
        <p className="mt-0.5 font-semibold break-words text-[#25324A]">
          {value}
        </p>
      </div>
    </div>
  )
}

function StateCard({
  icon: Icon,
  title,
  message,
  showRetry = false,
  onRetry,
}: {
  icon: LucideIcon
  title: string
  message: string
  showRetry?: boolean
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
      <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
        <Icon size={32} />
      </span>
      <h1 className="mt-5 text-2xl font-bold text-[#25324A]">{title}</h1>
      <p className="mt-2 max-w-md leading-6 text-[#6b675c]">{message}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/dashboard/user/orders"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
        >
          <ArrowLeft size={17} />
          Back to My Orders
        </Link>
        {showRetry && onRetry && (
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
      </div>
    </div>
  )
}

export default function OrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const isValidId = OBJECT_ID_PATTERN.test(id)

  const [loadState, setLoadState] = useState<LoadState>(
    isValidId ? "loading" : "invalid"
  )
  const [order, setOrder] = useState<BuyerOrder | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [imageError, setImageError] = useState(false)

  const [paymentCardType, setPaymentCardType] = useState("")
  const [isRetryingPayment, setIsRetryingPayment] = useState(false)
  const [retryError, setRetryError] = useState("")

  useEffect(() => {
    if (!isValidId) return

    const controller = new AbortController()

    async function loadOrder() {
      setLoadState("loading")
      setImageError(false)
      try {
        const { data } = await buyerFetch<BuyerOrder>(
          `/api/orders/${encodeURIComponent(id)}`
        )
        setOrder(data)
        setLoadState("ready")
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        if (error instanceof BuyerApiError && error.status === 401) {
          router.replace(
            `/login?callbackURL=${encodeURIComponent(`/dashboard/user/orders/${id}`)}`
          )
          return
        }
        setOrder(null)
        // The backend returns the same 404 for missing orders and for
        // orders belonging to another buyer — never leak which one.
        setLoadState(
          error instanceof BuyerApiError && error.status === 404
            ? "not-found"
            : error instanceof BuyerApiError && error.status === 400
              ? "invalid"
              : "error"
        )
      }
    }

    loadOrder()
    return () => controller.abort()
  }, [id, isValidId, reloadKey, router])

  // Best-effort payment-method enrichment from the buyer's own payment
  // history (card type is recorded on payment records, not on orders).
  // Failure is ignored — the order details still render without it.
  useEffect(() => {
    if (loadState !== "ready" || !order) return
    const currentOrderId = order._id
    let cancelled = false

    async function loadCardType() {
      try {
        const { data } = await buyerFetch<
          { orderId?: string; cardType?: string }[]
        >("/api/payments/my-payments?page=1&limit=100")
        if (cancelled || !Array.isArray(data)) return
        const match = data.find((payment) => payment.orderId === currentOrderId)
        if (match?.cardType?.trim()) setPaymentCardType(match.cardType.trim())
      } catch {
        // Optional enrichment only.
      }
    }

    loadCardType()
    return () => {
      cancelled = true
    }
  }, [loadState, order])

  const batchInfo = order?.batchInfo ?? null
  const batchTitle =
    order?.batchTitle?.trim() ||
    batchInfo?.title?.trim() ||
    order?.cropName?.trim() ||
    batchInfo?.cropName?.trim() ||
    "Harvest order"
  const imageSrc = getImageSrc(batchInfo?.image ?? order?.batchImage)

  // Retry is only offered when the backend still considers the order
  // payable: pending payment, unpaid/failed, and no live transaction
  // claim (a claimed tranId means an attempt is already in progress).
  const isRetryEligible = Boolean(
    order &&
    order.status === "pending_payment" &&
    (order.paymentStatus === "unpaid" || order.paymentStatus === "failed") &&
    !order.tranId
  )

  async function handleRetryPayment() {
    if (isRetryingPayment || !order) return
    setIsRetryingPayment(true)
    setRetryError("")
    try {
      const { data } = await buyerFetch<{ gatewayUrl?: string }>(
        "/api/payments/retry",
        { method: "POST", body: { orderId: order._id } }
      )
      if (!isValidGatewayUrl(data.gatewayUrl)) {
        setRetryError(
          "Payment could not be started. Your order is still unpaid — please try again in a moment."
        )
        return
      }
      window.location.href = data.gatewayUrl
    } catch (error) {
      if (error instanceof BuyerApiError && error.status === 401) {
        router.replace(
          `/login?callbackURL=${encodeURIComponent(`/dashboard/user/orders/${id}`)}`
        )
        return
      }
      setRetryError(
        error instanceof BuyerApiError && error.status === 409
          ? "A payment attempt is already in progress for this order. Please wait a moment and refresh."
          : error instanceof BuyerApiError
            ? error.message
            : "Payment could not be started. Your order is still unpaid — please try again."
      )
    } finally {
      setIsRetryingPayment(false)
    }
  }

  const subtotal =
    typeof order?.quantityKg === "number" &&
    typeof order?.pricePerKg === "number"
      ? order.quantityKg * order.pricePerKg
      : null

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-sm"
      >
        <Link
          href="/dashboard/user/orders"
          className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
        >
          <ArrowLeft size={16} />
          My Orders
        </Link>
        <ChevronRight size={15} className="text-[#6b675c]" aria-hidden="true" />
        <span className="font-mono text-[#25324A]">#{id.slice(0, 8)}</span>
      </nav>

      {loadState === "loading" && isValidId && (
        <div className="animate-pulse space-y-6" aria-hidden="true">
          <div className="h-28 rounded-2xl bg-[#25324A]/10" />
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="h-96 rounded-2xl bg-[#25324A]/10" />
            <div className="h-96 rounded-2xl bg-[#25324A]/10" />
          </div>
        </div>
      )}

      {(!isValidId || loadState === "invalid") && (
        <StateCard
          icon={SearchX}
          title="Invalid order link"
          message="This order link doesn't look valid. Please go back to My Orders and open the order from there."
        />
      )}

      {loadState === "not-found" && (
        <StateCard
          icon={SearchX}
          title="Order not found"
          message="This order could not be found. It may no longer exist — please check My Orders for your other pre-orders."
        />
      )}

      {loadState === "error" && (
        <div role="alert">
          <StateCard
            icon={AlertCircle}
            title="Couldn't load this order"
            message="We couldn't load the order details right now. Please check your connection and try again."
            showRetry
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      )}

      {loadState === "ready" && order && (
        <>
          {/* Status summary */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold break-words text-[#25324A]">
                  {batchTitle}
                </h1>
                <p className="mt-1 font-mono text-sm text-[#6b675c]">
                  Order #{order._id}
                </p>
                <p className="mt-1 text-sm text-[#6b675c]">
                  Placed {formatDate(order.createdAt)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${orderStatusBadgeClass(order.status)}`}
                >
                  {prettyStatus(order.status)}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${paymentStatusBadgeClass(order.paymentStatus)}`}
                >
                  Payment: {prettyStatus(order.paymentStatus)}
                </span>
              </div>
            </div>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            {/* Batch + delivery information */}
            <div className="space-y-6">
              <section className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
                <div className="relative aspect-[16/8] overflow-hidden bg-[#F4F1EA]">
                  {imageSrc && !imageError ? (
                    // Plain <img>: batch images can come from any domain.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageSrc}
                      alt={batchTitle}
                      onError={() => setImageError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#B65F45]">
                      <Sprout size={52} />
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <h2 className="font-bold text-[#25324A]">Harvest Details</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <DetailRow
                      icon={Sprout}
                      label="Crop"
                      value={
                        batchInfo?.cropName?.trim() ||
                        order.cropName?.trim() ||
                        "Not specified"
                      }
                    />
                    {batchInfo?.category?.trim() && (
                      <DetailRow
                        icon={PackageCheck}
                        label="Category"
                        value={batchInfo.category}
                      />
                    )}
                    <DetailRow
                      icon={CalendarDays}
                      label="Harvest date"
                      value={formatDate(batchInfo?.harvestDate)}
                    />
                    <DetailRow
                      icon={MapPin}
                      label="Harvest district"
                      value={batchInfo?.district?.trim() || "Not specified"}
                    />
                    {order.operatorName?.trim() && (
                      <DetailRow
                        icon={Tractor}
                        label="Operator / Farm"
                        value={order.operatorName}
                      />
                    )}
                    {batchInfo?.status && (
                      <DetailRow
                        icon={PackageCheck}
                        label="Batch status"
                        value={prettyStatus(batchInfo.status)}
                      />
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm">
                <h2 className="font-bold text-[#25324A]">
                  Delivery Information
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <DetailRow
                    icon={UserRound}
                    label="Buyer"
                    value={order.buyerName?.trim() || "Not provided"}
                  />
                  <DetailRow
                    icon={Phone}
                    label="Phone"
                    value={order.buyerPhone?.trim() || "Not provided"}
                  />
                  <DetailRow
                    icon={MapPin}
                    label="Delivery district"
                    value={order.district?.trim() || "Not provided"}
                  />
                  <DetailRow
                    icon={Truck}
                    label="Delivery address"
                    value={order.deliveryAddress?.trim() || "Not provided"}
                  />
                </div>
              </section>
            </div>

            {/* Pricing + payment */}
            <div className="space-y-6">
              <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm">
                <h2 className="font-bold text-[#25324A]">Price Breakdown</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#6b675c]">
                      {formatNumber(order.quantityKg)} kg × ৳
                      {formatAmount(order.pricePerKg)}
                    </dt>
                    <dd className="font-semibold text-[#25324A]">
                      {subtotal !== null ? `৳${formatAmount(subtotal)}` : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#6b675c]">Delivery charge</dt>
                    <dd className="font-semibold text-[#25324A]">
                      {typeof order.deliveryCharge === "number" &&
                      Number.isFinite(order.deliveryCharge)
                        ? order.deliveryCharge === 0
                          ? "Free"
                          : `৳${formatAmount(order.deliveryCharge)}`
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-dashed border-[#e8e2d8] pt-3">
                    <dt className="font-bold text-[#25324A]">Total amount</dt>
                    <dd className="text-lg font-bold text-[#25324A]">
                      ৳{formatAmount(order.totalAmount)}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#25324A]">
                  <Wallet size={19} className="text-[#B65F45]" />
                  Payment
                </h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6b675c]">Payment status</dt>
                    <dd>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentStatusBadgeClass(order.paymentStatus)}`}
                      >
                        {prettyStatus(order.paymentStatus)}
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6b675c]">Method</dt>
                    <dd className="font-semibold text-[#25324A]">
                      {paymentCardType || "SSLCommerz"}
                    </dd>
                  </div>
                  {order.tranId && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="shrink-0 text-[#6b675c]">
                        Transaction ID
                      </dt>
                      <dd className="font-mono text-xs break-all text-[#25324A]">
                        {order.tranId}
                      </dd>
                    </div>
                  )}
                </dl>

                {order.paymentStatus === "paid" ? (
                  <p
                    className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700"
                    role="status"
                  >
                    <CircleCheck size={16} className="mt-0.5 shrink-0" />
                    This order has been paid. No further action is needed.
                  </p>
                ) : isRetryEligible ? (
                  <>
                    <Button
                      type="button"
                      size="lg"
                      onClick={handleRetryPayment}
                      disabled={isRetryingPayment}
                      className="mt-5 h-12 w-full bg-[#25324A] font-semibold text-white hover:bg-[#B65F45]"
                    >
                      {isRetryingPayment ? (
                        <>
                          <LoaderCircle className="animate-spin" />
                          Redirecting to payment...
                        </>
                      ) : (
                        "Retry Payment"
                      )}
                    </Button>
                    <p className="mt-2 text-center text-xs text-[#6b675c]">
                      You&apos;ll be taken to SSLCommerz to complete payment for
                      this order.
                    </p>
                  </>
                ) : order.status === "pending_payment" && order.tranId ? (
                  <p
                    className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
                    role="note"
                  >
                    <Info size={16} className="mt-0.5 shrink-0" />A payment
                    attempt is already in progress for this order. If you
                    didn&apos;t complete it, please refresh in a bit — a retry
                    button will appear once it is no longer pending.
                  </p>
                ) : (
                  <p
                    className="mt-5 flex items-start gap-2 rounded-lg border border-[#e8e2d8] bg-[#F4F1EA] px-3 py-2.5 text-sm text-[#6b675c]"
                    role="note"
                  >
                    <Info size={16} className="mt-0.5 shrink-0" />
                    This order doesn&apos;t need payment right now.
                  </p>
                )}

                {retryError && (
                  <p className="mt-3 text-sm text-red-600" role="alert">
                    {retryError}
                  </p>
                )}
              </section>

              <Link
                href="/dashboard/user/orders"
                className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
              >
                <ShoppingBag size={16} />
                View all my orders
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
