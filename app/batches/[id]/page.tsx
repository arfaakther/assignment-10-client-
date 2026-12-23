"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Info,
  LoaderCircle,
  MapPin,
  PackageCheck,
  Phone,
  RotateCcw,
  Scale,
  SearchX,
  Sprout,
  Tractor,
  Truck,
  UserRound,
  Wheat,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useToast } from "@/lib/toast"
import { getAuthToken, useSession } from "@/lib/auth-client"

// Same Express backend origin pattern used by the /batches page.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// Batch IDs are MongoDB ObjectIds (24 hex characters) — the backend
// rejects anything else with a 400, which we also check upfront here.
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/

// All 64 districts of Bangladesh (same list as the register/batches pages),
// used for the delivery district dropdown. The backend accepts any
// 1-100 char district string, but the form only offers real districts.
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

// One harvest batch as returned by GET /api/batches/:id.
// Every field is optional so missing API data is handled safely.
interface BatchDetails {
  _id?: string
  title?: string
  cropName?: string
  category?: string
  description?: string
  image?: string
  district?: string
  harvestDate?: string
  totalKg?: number
  availableKg?: number
  pricePerKg?: number
  minOrderKg?: number
  deliveryCharge?: number
  status?: string
  farmName?: string
  operatorName?: string
}

type LoadState = "loading" | "ready" | "invalid" | "not-found" | "error"

// Shapes of the order/payment API responses this page reads.
interface CreatedOrder {
  _id?: string
  totalAmount?: number
  status?: string
  paymentStatus?: string
}

interface InitiatePaymentResult {
  orderId?: string
  tranId?: string
  amount?: number
  currency?: string
  // Backend field name for SSLCommerz's GatewayPageURL.
  gatewayUrl?: string
}

function isValidNumber(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function formatNumber(value: number | undefined): string {
  return isValidNumber(value) ? value.toLocaleString("en-US") : "—"
}

// Money: keep up to 2 decimal places, no forced trailing zeros.
function formatAmount(value: number | undefined): string {
  return isValidNumber(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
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

// Backend API routes (orders/payments) require a Better Auth JWT:
// Authorization: Bearer <token>, minted from the session cookie via
// the existing getAuthToken() helper. Returns null when there is no
// valid session/token (e.g. expired) — callers treat that as logged out.
async function getBearerToken(): Promise<string | null> {
  const { data, error } = await getAuthToken()
  if (error || !data?.token) return null
  return data.token
}

// Only ever redirect to the real SSLCommerz hosts, over HTTPS.
function isValidGatewayUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === "https:" &&
      (url.hostname === "sandbox.sslcommerz.com" ||
        url.hostname === "securepay.sslcommerz.com")
    )
  } catch {
    return false
  }
}

function DetailItem({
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
        <p className="mt-0.5 font-semibold text-[#25324A]">{value}</p>
      </div>
    </div>
  )
}

// Batch image with a graceful fallback when the image is missing/broken.
// Keyed by batch id in the parent, so its error state resets per batch.
function BatchImage({ batch }: { batch: BatchDetails }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(batch.image)
  const statusLabel = batch.status
    ? batch.status.charAt(0).toUpperCase() + batch.status.slice(1)
    : null

  return (
    <div className="relative aspect-[16/9] overflow-hidden bg-[#F4F1EA]">
      {imageSrc && !imageError ? (
        // Plain <img>: batch images can come from any domain, and the
        // project has no next.config image-domain settings.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageSrc}
          alt={batch.title ?? batch.cropName ?? "Harvest batch"}
          onError={() => setImageError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[#B65F45]">
          <Sprout size={64} />
        </div>
      )}
      {statusLabel && batch.status && (
        <span
          className={`absolute top-4 left-4 rounded-full px-3 py-1 text-sm font-semibold shadow-sm ${getStatusBadgeClass(batch.status)}`}
        >
          {statusLabel}
        </span>
      )}
      {batch.category && (
        <span className="absolute top-4 right-4 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-[#25324A] shadow-sm">
          {batch.category}
        </span>
      )}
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
          href="/batches"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
        >
          <ArrowLeft size={17} />
          Back to Harvests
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

export default function BatchDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const toast = useToast()
  const { data: sessionData, isPending: isSessionPending } = useSession()
  const user = sessionData?.user ?? null

  const isValidId = OBJECT_ID_PATTERN.test(id)
  const [loadState, setLoadState] = useState<LoadState>(
    isValidId ? "loading" : "invalid"
  )
  const [batch, setBatch] = useState<BatchDetails | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [quantity, setQuantity] = useState("")
  const [quantityTouched, setQuantityTouched] = useState(false)
  const [orderAttempted, setOrderAttempted] = useState(false)
  const [orderInfoMessage, setOrderInfoMessage] = useState("")

  // Buyer delivery details (prefilled from the profile when available)
  const [phone, setPhone] = useState("")
  const [deliveryAddress, setDeliveryAddress] = useState("")
  const [district, setDistrict] = useState("")
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [addressTouched, setAddressTouched] = useState(false)
  const [districtTouched, setDistrictTouched] = useState(false)

  // Order/payment submission state. createdOrderId is set as soon as the
  // backend creates the order, so a payment retry never creates a second
  // order — it only re-runs payment initiation for the same order.
  const [isCreatingOrder, setIsCreatingOrder] = useState(false)
  const [isInitiatingPayment, setIsInitiatingPayment] = useState(false)
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null)
  const [orderError, setOrderError] = useState("")
  const [paymentError, setPaymentError] = useState("")
  const isProcessing = isCreatingOrder || isInitiatingPayment
  const [prefilledUserId, setPrefilledUserId] = useState<string | null>(null)

  // Load the batch from the public backend endpoint.
  useEffect(() => {
    // Malformed ids never reach the API — the render below derives the
    // "invalid" state directly from isValidId instead of setting state.
    if (!isValidId) {
      return
    }

    const controller = new AbortController()

    async function loadBatch() {
      setLoadState("loading")
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/batches/${encodeURIComponent(id)}`,
          { signal: controller.signal }
        )
        const json = (await response.json().catch(() => null)) as {
          success?: boolean
          data?: unknown
        } | null

        // The backend answers 400 for malformed ids and 404 for
        // missing or cancelled batches — show friendly states for both.
        if (response.status === 400) {
          setBatch(null)
          setLoadState("invalid")
          return
        }
        if (response.status === 404) {
          setBatch(null)
          setLoadState("not-found")
          return
        }
        if (
          !response.ok ||
          !json ||
          json.success !== true ||
          typeof json.data !== "object" ||
          json.data === null
        ) {
          throw new Error("Batch request failed")
        }

        const data = json.data as BatchDetails
        setBatch(data)
        setLoadState("ready")
        // Start the quantity at the minimum order for this batch.
        setQuantity(
          isValidNumber(data.minOrderKg) ? String(data.minOrderKg) : ""
        )
        setQuantityTouched(false)
        setOrderAttempted(false)
        setOrderInfoMessage("")
        setCreatedOrderId(null)
        setOrderError("")
        setPaymentError("")
      } catch (fetchError) {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return
        }
        setBatch(null)
        setLoadState("error")
      }
    }

    loadBatch()
    return () => controller.abort()
  }, [id, isValidId, reloadKey])

  // Prefill delivery fields from the logged-in buyer's profile, once
  // per user (never overwrites what the buyer has already typed).
  // Adjusting state during render is React's recommended pattern for
  // "reset/fill when a value changes" — it re-renders before commit.
  if (user && prefilledUserId !== user.id) {
    setPrefilledUserId(user.id)
    if (user.phone?.trim()) setPhone(user.phone)
    if (user.address?.trim()) setDeliveryAddress(user.address)
    if (user.district && districts.includes(user.district)) {
      setDistrict(user.district)
    }
  }

  // --- Pre-order panel calculations (frontend estimate only) ---
  const minOrderKg = batch?.minOrderKg
  const availableKg = batch?.availableKg
  const pricePerKg = batch?.pricePerKg
  const deliveryCharge = isValidNumber(batch?.deliveryCharge)
    ? batch.deliveryCharge
    : 0

  const parsedQuantity = quantity.trim() === "" ? NaN : Number(quantity)
  const quantityError = ((): string => {
    if (!batch) return ""
    if (quantity.trim() === "") return "Please enter a quantity in kilograms."
    if (!Number.isInteger(parsedQuantity)) {
      return "Quantity must be a whole number of kilograms."
    }
    if (isValidNumber(minOrderKg) && parsedQuantity < minOrderKg) {
      return `Minimum order is ${formatNumber(minOrderKg)} kg for this harvest.`
    }
    if (isValidNumber(availableKg) && parsedQuantity > availableKg) {
      return `Only ${formatNumber(availableKg)} kg are available for this harvest.`
    }
    return ""
  })()

  const showQuantityError =
    quantityError !== "" && (quantityTouched || orderAttempted)

  // Delivery field validation (mirrors the backend rules:
  // phone 6-30 chars, address required, district must be a real district).
  const phoneError = ((): string => {
    const value = phone.trim()
    if (value === "") return "Please enter your phone number."
    if (value.length < 6) return "Please enter a valid phone number."
    if (value.length > 30) return "Phone number is too long."
    return ""
  })()
  const addressError = ((): string => {
    const value = deliveryAddress.trim()
    if (value === "") return "Please enter your delivery address."
    if (value.length > 500) return "Delivery address is too long."
    return ""
  })()
  const districtError = ((): string => {
    if (district === "") return "Please select your delivery district."
    if (!districts.includes(district)) {
      return "Please select a valid district."
    }
    return ""
  })()
  const showPhoneError = phoneError !== "" && (phoneTouched || orderAttempted)
  const showAddressError =
    addressError !== "" && (addressTouched || orderAttempted)
  const showDistrictError =
    districtError !== "" && (districtTouched || orderAttempted)
  const estimatedTotal =
    quantityError === "" &&
    Number.isInteger(parsedQuantity) &&
    isValidNumber(pricePerKg)
      ? parsedQuantity * pricePerKg + deliveryCharge
      : null

  const isOpen = batch?.status === "open"
  const isSoldOut =
    isValidNumber(availableKg) &&
    isValidNumber(minOrderKg) &&
    availableKg < minOrderKg
  const canPreOrder = isOpen && !isSoldOut
  const isOperatorOrAdmin = user?.role === "operator" || user?.role === "admin"

  // One JSON POST helper for the authenticated order/payment APIs.
  // Sends ONLY the given body fields plus the Bearer JWT — prices,
  // totals and identities are always decided by the backend.
  async function postWithAuth<T>(
    path: string,
    body: unknown
  ): Promise<{
    status: number
    json: { success?: boolean; message?: string; data?: T } | null
  }> {
    const token = await getBearerToken()
    if (!token) {
      return { status: 401, json: null }
    }
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })
    const json = (await response.json().catch(() => null)) as {
      success?: boolean
      message?: string
      data?: T
    } | null
    return { status: response.status, json }
  }

  function friendlyOrderError(status: number, message?: string): string {
    if (status === 401) {
      return "Your session has expired. Please log in again to continue."
    }
    if (status === 403) {
      return "Only buyer accounts can place pre-orders. Please log in as a buyer."
    }
    // Backend validation/business messages are written for buyers
    // (e.g. minimum order, available stock, harvest closed).
    if (typeof message === "string" && message.trim()) return message
    return "We couldn't create your order. Please try again."
  }

  async function handlePreOrder() {
    // One submission at a time — repeated clicks can never create
    // duplicate orders (the button is also disabled while processing).
    if (isProcessing) return

    setOrderAttempted(true)
    setQuantityTouched(true)
    setPhoneTouched(true)
    setAddressTouched(true)
    setDistrictTouched(true)
    if (quantityError || phoneError || addressError || districtError) return
    if (isSessionPending) return

    if (!user) {
      // Send logged-out visitors to login, then back to this batch.
      router.push(`/login?callbackURL=${encodeURIComponent(`/batches/${id}`)}`)
      return
    }

    if (isOperatorOrAdmin) {
      setOrderInfoMessage(
        "Pre-orders can only be placed with a buyer account. Please log in as a buyer to pre-order this harvest."
      )
      return
    }

    setOrderError("")
    setPaymentError("")
    setOrderInfoMessage("")

    let orderId = createdOrderId
    let redirecting = false

    try {
      // Step 1: create the order (skipped on payment retry — the
      // already-created order id is reused, never duplicated).
      if (!orderId) {
        setIsCreatingOrder(true)
        const { status, json } = await postWithAuth<CreatedOrder>(
          "/api/orders",
          {
            batchId: id,
            quantityKg: parsedQuantity,
            buyerPhone: phone.trim(),
            deliveryAddress: deliveryAddress.trim(),
            district,
          }
        )

        if (status === 401) {
          router.push(
            `/login?callbackURL=${encodeURIComponent(`/batches/${id}`)}`
          )
          return
        }
        if (status < 200 || status >= 300 || json?.success !== true) {
          const message = friendlyOrderError(status, json?.message)
          setOrderError(message)
          toast.error(message)
          return
        }

        const newOrderId = json.data?._id
        if (
          typeof newOrderId !== "string" ||
          !OBJECT_ID_PATTERN.test(newOrderId)
        ) {
          const message =
            "Your order may have been created, but we couldn't read its confirmation. Please check your orders before trying again."
          setOrderError(message)
          toast.error(message)
          return
        }
        orderId = newOrderId
        setCreatedOrderId(newOrderId)
      }

      // Step 2: initiate SSLCommerz payment for this order, then
      // redirect the buyer to the gateway URL the backend returns.
      setIsInitiatingPayment(true)
      const { status, json } = await postWithAuth<InitiatePaymentResult>(
        "/api/payments/initiate",
        { orderId }
      )

      if (status < 200 || status >= 300 || json?.success !== true) {
        const message =
          status === 409
            ? "A payment attempt is already in progress for this order. Please wait a moment, then try again — your order has not been paid yet."
            : "Payment could not be started, but your order was created successfully and is unpaid. You can retry checkout below — no new order will be created."
        setPaymentError(message)
        toast.error(message)
        return
      }

      const gatewayUrl = json.data?.gatewayUrl
      if (!isValidGatewayUrl(gatewayUrl)) {
        const message =
          "Payment could not be started, but your order was created successfully and is unpaid. You can retry checkout below — no new order will be created."
        setPaymentError(message)
        toast.error(message)
        return
      }

      redirecting = true
      window.location.href = gatewayUrl
    } catch {
      if (orderId) {
        const message =
          "Payment could not be started, but your order was created successfully and is unpaid. You can retry checkout below — no new order will be created."
        setPaymentError(message)
        toast.error(message)
      } else {
        const message =
          "We couldn't connect to the server to create your order. Please check your connection and try again."
        setOrderError(message)
        toast.error(message)
      }
    } finally {
      if (!redirecting) {
        setIsCreatingOrder(false)
        setIsInitiatingPayment(false)
      }
    }
  }

  const pageTitle = batch?.title?.trim() || batch?.cropName?.trim() || "Harvest"

  return (
    <main className="bg-[#F4F1EA]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-sm"
        >
          <Link
            href="/batches"
            className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Harvests
          </Link>
          <ChevronRight
            size={15}
            className="text-[#6b675c]"
            aria-hidden="true"
          />
          <span className="max-w-[55vw] truncate font-medium text-[#25324A] sm:max-w-none">
            {loadState === "ready" ? pageTitle : "Batch details"}
          </span>
        </nav>

        {/* Loading skeleton */}
        {isValidId && loadState === "loading" && (
          <div
            className="mt-6 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]"
            aria-hidden="true"
          >
            <div className="overflow-hidden rounded-3xl border border-[#e8e2d8] bg-white shadow-sm">
              <div className="aspect-[16/9] animate-pulse bg-[#25324A]/10" />
              <div className="animate-pulse space-y-4 p-6 sm:p-8">
                <div className="h-8 w-2/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-24 rounded bg-[#25324A]/10" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="h-16 rounded-xl bg-[#25324A]/10" />
                  <div className="h-16 rounded-xl bg-[#25324A]/10" />
                  <div className="h-16 rounded-xl bg-[#25324A]/10" />
                  <div className="h-16 rounded-xl bg-[#25324A]/10" />
                </div>
              </div>
            </div>
            <div className="h-96 animate-pulse rounded-2xl bg-[#25324A]/10" />
          </div>
        )}

        {/* Invalid link */}
        {(!isValidId || loadState === "invalid") && (
          <div className="mt-6">
            <StateCard
              icon={SearchX}
              title="Invalid harvest link"
              message="This harvest link doesn't look valid. Please go back to the harvest list and open the batch from there."
            />
          </div>
        )}

        {/* Not found (including cancelled batches, which the backend hides) */}
        {loadState === "not-found" && (
          <div className="mt-6">
            <StateCard
              icon={SearchX}
              title="Harvest not found"
              message="This harvest could not be found. It may have been removed or is no longer available. Please browse the latest harvests instead."
            />
          </div>
        )}

        {/* API / network error */}
        {loadState === "error" && (
          <div className="mt-6" role="alert">
            <StateCard
              icon={AlertCircle}
              title="Couldn't load this harvest"
              message="We couldn't load the harvest details right now. Please check your connection and try again."
              showRetry
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          </div>
        )}

        {/* Batch details */}
        {isValidId && loadState === "ready" && batch && (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
            {/* Main information */}
            <article className="overflow-hidden rounded-3xl border border-[#e8e2d8] bg-white shadow-sm">
              <BatchImage key={id} batch={batch} />

              <div className="p-6 sm:p-8">
                <h1 className="text-2xl font-bold text-[#25324A] sm:text-3xl">
                  {pageTitle}
                </h1>

                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[#B65F45]">
                  <Wheat size={16} />
                  {batch.cropName?.trim() || "Crop not specified"}
                  {batch.category && (
                    <span className="text-[#6b675c]">· {batch.category}</span>
                  )}
                </p>

                {batch.description?.trim() && (
                  <p className="mt-5 leading-7 whitespace-pre-line text-[#6b675c]">
                    {batch.description}
                  </p>
                )}

                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <DetailItem
                    icon={MapPin}
                    label="District"
                    value={batch.district?.trim() || "Not specified"}
                  />
                  <DetailItem
                    icon={CalendarDays}
                    label="Harvest date"
                    value={formatHarvestDate(batch.harvestDate)}
                  />
                  {batch.farmName?.trim() && (
                    <DetailItem
                      icon={Tractor}
                      label="Farm / Group"
                      value={batch.farmName}
                    />
                  )}
                  {batch.operatorName?.trim() && (
                    <DetailItem
                      icon={UserRound}
                      label="Operator"
                      value={batch.operatorName}
                    />
                  )}
                  {isValidNumber(batch.totalKg) && (
                    <DetailItem
                      icon={Scale}
                      label="Total quantity"
                      value={`${formatNumber(batch.totalKg)} kg`}
                    />
                  )}
                  <DetailItem
                    icon={PackageCheck}
                    label="Available quantity"
                    value={`${formatNumber(batch.availableKg)} kg`}
                  />
                  <DetailItem
                    icon={Scale}
                    label="Minimum order"
                    value={`${formatNumber(batch.minOrderKg)} kg`}
                  />
                  <DetailItem
                    icon={Truck}
                    label="Delivery charge"
                    value={
                      isValidNumber(batch.deliveryCharge)
                        ? batch.deliveryCharge === 0
                          ? "Free"
                          : `৳${formatAmount(batch.deliveryCharge)}`
                        : "Not specified"
                    }
                  />
                </div>
              </div>
            </article>

            {/* Pre-order panel */}
            <aside className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm lg:sticky lg:top-24">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#25324A]">
                <Sprout size={20} className="text-[#B65F45]" />
                Pre-order this harvest
              </h2>

              <p className="mt-4 text-3xl font-bold text-[#25324A]">
                {isValidNumber(pricePerKg)
                  ? `৳${formatAmount(pricePerKg)}`
                  : "—"}
                <span className="text-base font-medium text-[#6b675c]">
                  {" "}
                  /kg
                </span>
              </p>

              <dl className="mt-5 space-y-3 border-t border-dashed border-[#e8e2d8] pt-5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#6b675c]">Harvest</dt>
                  <dd className="truncate text-right font-semibold text-[#25324A]">
                    {pageTitle}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6b675c]">Available</dt>
                  <dd className="font-semibold text-[#25324A]">
                    {formatNumber(availableKg)} kg
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6b675c]">Minimum order</dt>
                  <dd className="font-semibold text-[#25324A]">
                    {formatNumber(minOrderKg)} kg
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#6b675c]">Delivery charge</dt>
                  <dd className="font-semibold text-[#25324A]">
                    {isValidNumber(batch.deliveryCharge)
                      ? batch.deliveryCharge === 0
                        ? "Free"
                        : `৳${formatAmount(batch.deliveryCharge)}`
                      : "Not specified"}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 space-y-2">
                <label
                  htmlFor="quantity"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Quantity (kg)
                </label>
                <div className="relative">
                  <input
                    id="quantity"
                    type="number"
                    min={isValidNumber(minOrderKg) ? minOrderKg : 1}
                    max={isValidNumber(availableKg) ? availableKg : undefined}
                    step={1}
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.target.value)
                      setOrderInfoMessage("")
                    }}
                    onBlur={() => setQuantityTouched(true)}
                    disabled={!canPreOrder || isProcessing}
                    aria-invalid={showQuantityError}
                    aria-describedby={
                      showQuantityError ? "quantity-error" : "quantity-hint"
                    }
                    className={`w-full rounded-lg border bg-white px-4 py-3 pr-12 text-sm text-[#25324A] transition outline-none placeholder:text-[#9a9584] focus:ring-2 disabled:opacity-60 ${
                      showQuantityError
                        ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                        : "border-[#d8d2c4] focus:border-[#B65F45] focus:ring-[#B65F45]/25"
                    }`}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-medium text-[#6b675c]">
                    kg
                  </span>
                </div>
                {showQuantityError ? (
                  <p
                    id="quantity-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {quantityError}
                  </p>
                ) : (
                  <p id="quantity-hint" className="text-sm text-[#6b675c]">
                    Whole kilograms only
                    {isValidNumber(minOrderKg) &&
                      `, minimum ${formatNumber(minOrderKg)} kg`}
                    {isValidNumber(availableKg) &&
                      `, up to ${formatNumber(availableKg)} kg available`}
                    .
                  </p>
                )}
              </div>

              {/* Phone */}
              <div className="mt-5 space-y-2">
                <label
                  htmlFor="buyer-phone"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Phone number <span className="text-[#B65F45]">*</span>
                </label>
                <div className="relative">
                  <Phone
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
                  />
                  <input
                    id="buyer-phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    onBlur={() => setPhoneTouched(true)}
                    placeholder="+880 1XXXXXXXXX"
                    autoComplete="tel"
                    disabled={!canPreOrder || isProcessing}
                    aria-invalid={showPhoneError}
                    aria-describedby={
                      showPhoneError ? "phone-error" : undefined
                    }
                    className={`w-full rounded-lg border bg-white py-3 pr-4 pl-11 text-sm text-[#25324A] transition outline-none placeholder:text-[#9a9584] focus:ring-2 disabled:opacity-60 ${
                      showPhoneError
                        ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                        : "border-[#d8d2c4] focus:border-[#B65F45] focus:ring-[#B65F45]/25"
                    }`}
                  />
                </div>
                {showPhoneError && (
                  <p
                    id="phone-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {phoneError}
                  </p>
                )}
              </div>

              {/* Delivery address */}
              <div className="space-y-2">
                <label
                  htmlFor="delivery-address"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Delivery address <span className="text-[#B65F45]">*</span>
                </label>
                <textarea
                  id="delivery-address"
                  value={deliveryAddress}
                  onChange={(event) => setDeliveryAddress(event.target.value)}
                  onBlur={() => setAddressTouched(true)}
                  placeholder="House, road, area, landmark..."
                  autoComplete="street-address"
                  rows={2}
                  disabled={!canPreOrder || isProcessing}
                  aria-invalid={showAddressError}
                  aria-describedby={
                    showAddressError ? "address-error" : undefined
                  }
                  className={`w-full resize-none rounded-lg border bg-white px-4 py-3 text-sm text-[#25324A] transition outline-none placeholder:text-[#9a9584] focus:ring-2 disabled:opacity-60 ${
                    showAddressError
                      ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                      : "border-[#d8d2c4] focus:border-[#B65F45] focus:ring-[#B65F45]/25"
                  }`}
                />
                {showAddressError && (
                  <p
                    id="address-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {addressError}
                  </p>
                )}
              </div>

              {/* Delivery district */}
              <div className="space-y-2">
                <label
                  htmlFor="delivery-district"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Delivery district <span className="text-[#B65F45]">*</span>
                </label>
                <div className="relative">
                  <select
                    id="delivery-district"
                    value={district}
                    onChange={(event) => setDistrict(event.target.value)}
                    onBlur={() => setDistrictTouched(true)}
                    disabled={!canPreOrder || isProcessing}
                    aria-invalid={showDistrictError}
                    aria-describedby={
                      showDistrictError ? "district-error" : undefined
                    }
                    className={`w-full appearance-none rounded-lg border bg-white px-4 py-3 pr-11 text-sm text-[#25324A] transition outline-none focus:ring-2 disabled:opacity-60 ${
                      showDistrictError
                        ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                        : "border-[#d8d2c4] focus:border-[#B65F45] focus:ring-[#B65F45]/25"
                    } ${district ? "" : "text-[#9a9584]"}`}
                  >
                    <option value="" disabled>
                      Select your district
                    </option>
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
                {showDistrictError && (
                  <p
                    id="district-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {districtError}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between rounded-lg bg-[#F4F1EA] px-4 py-3">
                <span className="text-sm font-medium text-[#6b675c]">
                  Estimated total
                </span>
                <span className="text-lg font-bold text-[#25324A]">
                  {estimatedTotal !== null
                    ? `৳${formatAmount(estimatedTotal)}`
                    : "—"}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#6b675c]">
                Estimate only (quantity × price + delivery). The backend
                calculates the final amount from this harvest&apos;s price.
              </p>

              {orderError && (
                <p
                  className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                  role="alert"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {orderError}
                </p>
              )}

              {paymentError && (
                <p
                  className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
                  role="alert"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    {paymentError}
                    {createdOrderId && (
                      <span className="mt-1 block text-xs break-all opacity-80">
                        Order ID: {createdOrderId}
                      </span>
                    )}
                  </span>
                </p>
              )}

              <button
                type="button"
                onClick={handlePreOrder}
                disabled={
                  isSessionPending ||
                  isProcessing ||
                  !canPreOrder ||
                  isOperatorOrAdmin
                }
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#25324A] text-base font-semibold text-white transition hover:bg-[#B65F45] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSessionPending ? (
                  "Checking your session..."
                ) : isCreatingOrder ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Creating your order...
                  </>
                ) : isInitiatingPayment ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Redirecting to payment...
                  </>
                ) : !canPreOrder ? (
                  isSoldOut && isOpen ? (
                    "Sold out"
                  ) : (
                    "Not available for pre-order"
                  )
                ) : isOperatorOrAdmin ? (
                  "Buyers only"
                ) : createdOrderId ? (
                  <>
                    Retry Payment
                    <ArrowRight size={18} />
                  </>
                ) : (
                  <>
                    Pre-Order Now
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              {isSessionPending && (
                <p className="mt-3 text-center text-sm text-[#6b675c]">
                  Checking whether you&apos;re logged in...
                </p>
              )}

              {!isSessionPending && !user && canPreOrder && (
                <p className="mt-3 text-center text-sm text-[#6b675c]">
                  You&apos;ll log in first, then come right back to this
                  harvest.
                </p>
              )}

              {!isSessionPending && isOperatorOrAdmin && canPreOrder && (
                <p
                  className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
                  role="note"
                >
                  <Info size={16} className="mt-0.5 shrink-0" />
                  You&apos;re logged in as an{" "}
                  {user?.role === "admin" ? "admin" : "operator"}, so you
                  can&apos;t place a buyer pre-order. Please log in with a buyer
                  account instead.
                </p>
              )}

              {orderInfoMessage && (
                <p
                  className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
                  role="status"
                >
                  <Info size={16} className="mt-0.5 shrink-0" />
                  {orderInfoMessage}
                </p>
              )}

              {!canPreOrder && isOpen && isSoldOut && (
                <p className="mt-3 text-center text-sm text-[#6b675c]">
                  This harvest no longer has enough quantity available to meet
                  its minimum order.
                </p>
              )}
              {!canPreOrder && !isOpen && (
                <p className="mt-3 text-center text-sm text-[#6b675c]">
                  This harvest is {batch.status ?? "unavailable"} and can no
                  longer be pre-ordered.
                </p>
              )}
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}
