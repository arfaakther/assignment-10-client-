"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  CalendarDays,
  CircleCheck,
  Info,
  LoaderCircle,
  PackagePlus,
  RotateCcw,
  Sprout,
  Tag,
  Tractor,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { getAuthToken, useSession } from "@/lib/auth-client"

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

interface CropOption {
  _id?: string
  name?: string
  category?: string
  isActive?: boolean
}

type FieldKey =
  | "cropId"
  | "title"
  | "image"
  | "district"
  | "harvestDate"
  | "totalKg"
  | "pricePerKg"
  | "minOrderKg"
  | "deliveryCharge"
  | "description"

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

const labelClass = "text-sm font-semibold text-[#25324A]"

function fieldClass(hasError: boolean) {
  return hasError
    ? `${inputClass} border-red-400 focus:border-red-500 focus:ring-red-500/20`
    : inputClass
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm text-red-600" role="alert">
      {message}
    </p>
  )
}

// Today's date as yyyy-mm-dd in local time (for the date input's min).
function getTodayString(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function parseWholeNumber(value: string): number {
  if (!value.trim()) return NaN
  return Number(value)
}

// Small preview of the entered crop image URL (keyed by URL in the
// parent so a broken image state resets when the URL changes).
function ImagePreview({ url }: { url: string }) {
  const [imageError, setImageError] = useState(false)
  if (!isHttpUrl(url.trim()) || imageError) return null

  return (
    // Plain <img>: crop images can come from any domain.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url.trim()}
      alt="Crop image preview"
      onError={() => setImageError(true)}
      className="h-36 w-full rounded-lg border border-[#e8e2d8] object-cover"
    />
  )
}

export default function CreateHarvestBatchPage() {
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null
  const isVerified = user?.isVerified === true

  // Form values
  const [cropId, setCropId] = useState("")
  const [title, setTitle] = useState("")
  const [image, setImage] = useState("")
  const [district, setDistrict] = useState("")
  const [harvestDate, setHarvestDate] = useState("")
  const [totalKg, setTotalKg] = useState("")
  const [pricePerKg, setPricePerKg] = useState("")
  const [minOrderKg, setMinOrderKg] = useState("")
  const [deliveryCharge, setDeliveryCharge] = useState("0")
  const [description, setDescription] = useState("")

  // Crops for the dropdown (active crops only, from the public API)
  const [crops, setCrops] = useState<CropOption[]>([])
  const [isLoadingCrops, setIsLoadingCrops] = useState(true)
  const [cropsError, setCropsError] = useState("")
  const [cropsReloadKey, setCropsReloadKey] = useState(0)

  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  function markTouched(field: FieldKey) {
    setTouched((prev) => ({ ...prev, [field]: true }))
  }

  // Load active crops for the select dropdown.
  useEffect(() => {
    const controller = new AbortController()

    async function loadCrops() {
      setIsLoadingCrops(true)
      setCropsError("")
      try {
        const response = await fetch(`${API_BASE_URL}/api/crops?limit=100`, {
          signal: controller.signal,
        })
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
          throw new Error("Crops request failed")
        }
        setCrops(
          json.data.filter(
            (item): item is CropOption =>
              typeof item === "object" &&
              item !== null &&
              typeof (item as CropOption)._id === "string"
          )
        )
      } catch (fetchError) {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return
        }
        setCrops([])
        setCropsError(
          "We couldn't load the crop list. Please retry — you need an active crop to publish a harvest."
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingCrops(false)
        }
      }
    }

    loadCrops()
    return () => controller.abort()
  }, [cropsReloadKey])

  // --- Validation (mirrors the backend rules) ---
  const totalKgValue = parseWholeNumber(totalKg)
  const minOrderKgValue = parseWholeNumber(minOrderKg)
  const priceValue = pricePerKg.trim() === "" ? NaN : Number(pricePerKg)
  const deliveryValue =
    deliveryCharge.trim() === "" ? 0 : Number(deliveryCharge)
  const todayString = getTodayString()

  const errors: Partial<Record<FieldKey, string>> = {
    cropId: cropId ? "" : "Please select a crop.",
    title: !title.trim()
      ? "Please enter a batch title."
      : title.trim().length > 150
        ? "Batch title is too long (max 150 characters)."
        : "",
    image: !image.trim()
      ? "Please enter a crop image URL."
      : !isHttpUrl(image.trim())
        ? "Please enter a valid image URL starting with http:// or https://."
        : image.trim().length > 2048
          ? "Image URL is too long."
          : "",
    district:
      district && districts.includes(district)
        ? ""
        : "Please select your district.",
    harvestDate: !harvestDate
      ? "Please choose a harvest date."
      : harvestDate < todayString
        ? "Harvest date cannot be in the past."
        : "",
    totalKg:
      !Number.isInteger(totalKgValue) || totalKgValue <= 0
        ? "Please enter a whole-number total quantity greater than 0."
        : "",
    pricePerKg:
      !Number.isFinite(priceValue) || priceValue <= 0
        ? "Please enter a price per kg greater than 0."
        : "",
    minOrderKg:
      !Number.isInteger(minOrderKgValue) || minOrderKgValue <= 0
        ? "Please enter a whole-number minimum order greater than 0."
        : Number.isInteger(totalKgValue) &&
            totalKgValue > 0 &&
            minOrderKgValue > totalKgValue
          ? "Minimum order cannot exceed total quantity."
          : "",
    deliveryCharge:
      !Number.isFinite(deliveryValue) || deliveryValue < 0
        ? "Delivery charge cannot be negative."
        : "",
    description: !description.trim()
      ? "Please enter a description."
      : description.trim().length > 2000
        ? "Description is too long (max 2000 characters)."
        : "",
  }

  function showError(field: FieldKey): boolean {
    return Boolean(errors[field]) && (touched[field] || submitAttempted)
  }

  const hasAnyError = Object.values(errors).some(Boolean)
  // Available quantity starts equal to the total (set by the backend).
  const availablePreview =
    Number.isInteger(totalKgValue) && totalKgValue > 0
      ? String(totalKgValue)
      : ""

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || !isVerified) return

    setSubmitAttempted(true)
    setFormError("")
    setSuccessMessage("")
    if (hasAnyError) return

    let succeeded = false
    setIsSubmitting(true)
    try {
      // Orders/batches APIs require the Better Auth JWT (Bearer token),
      // minted from the session cookie by the existing helper.
      const { data: tokenData, error: tokenError } = await getAuthToken()
      if (tokenError || !tokenData?.token) {
        router.push(
          `/login?callbackURL=${encodeURIComponent("/dashboard/operator/batches/new")}`
        )
        return
      }

      // Send ONLY the fields the backend validation accepts.
      // operatorId, farmName, availableKg and status are always
      // decided on the server — never from this form.
      const response = await fetch(`${API_BASE_URL}/api/batches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenData.token}`,
        },
        body: JSON.stringify({
          cropId,
          title: title.trim(),
          description: description.trim(),
          image: image.trim(),
          district,
          harvestDate,
          totalKg: totalKgValue,
          minOrderKg: minOrderKgValue,
          pricePerKg: priceValue,
          deliveryCharge: deliveryValue,
        }),
      })
      const json = (await response.json().catch(() => null)) as {
        success?: boolean
        message?: string
        data?: { _id?: string; title?: string }
      } | null

      if (!response.ok || !json || json.success !== true) {
        if (response.status === 401) {
          router.push(
            `/login?callbackURL=${encodeURIComponent("/dashboard/operator/batches/new")}`
          )
          return
        }
        if (response.status === 403) {
          setFormError(
            "Only verified operator accounts can create harvests. Please ask an admin to verify your account, then try again."
          )
          return
        }
        // Backend validation/business messages are written for operators
        // (e.g. inactive crop, minimum order rules).
        setFormError(
          typeof json?.message === "string" && json.message.trim()
            ? json.message
            : "We couldn't create this harvest. Please review the form and try again."
        )
        return
      }

      succeeded = true
      setSuccessMessage(
        `Harvest "${json.data?.title?.trim() || title.trim()}" created successfully! Redirecting to My Batches...`
      )
      window.setTimeout(() => {
        router.replace("/dashboard/operator/batches")
      }, 1400)
    } catch {
      setFormError(
        "We couldn't connect to the server to create this harvest. Please check your connection and try again."
      )
    } finally {
      if (!succeeded) {
        setIsSubmitting(false)
      }
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <PackagePlus size={28} className="text-[#B65F45]" />
          Create Harvest Batch
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Publish an upcoming harvest for pre-order. It will appear on the
          public marketplace as soon as it is created.
        </p>
      </div>

      {/* Verification notice (backend enforces this too, with a 403) */}
      {!isVerified && (
        <p
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          role="note"
        >
          <Info size={17} className="mt-0.5 shrink-0" />
          Your operator account is not verified yet. An admin needs to verify
          you before you can publish harvests, so this form is disabled for now.
        </p>
      )}

      {formError && (
        <div
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{formError}</p>
        </div>
      )}

      {successMessage && (
        <div
          className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          role="status"
        >
          <CircleCheck size={18} className="mt-0.5 shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <fieldset
          disabled={!isVerified || isSubmitting}
          className="space-y-6 disabled:opacity-70"
        >
          {/* Crop information */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-[#25324A]">
              <Sprout size={19} className="text-[#B65F45]" />
              Crop Information
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="crop" className={labelClass}>
                  Select Crop <span className="text-[#B65F45]">*</span>
                </label>
                <select
                  id="crop"
                  value={cropId}
                  onChange={(event) => setCropId(event.target.value)}
                  onBlur={() => markTouched("cropId")}
                  disabled={isLoadingCrops}
                  aria-invalid={showError("cropId")}
                  aria-describedby={
                    showError("cropId") ? "crop-error" : undefined
                  }
                  className={`${fieldClass(showError("cropId"))} appearance-none ${
                    cropId ? "" : "text-[#9a9584]"
                  }`}
                >
                  <option value="" disabled>
                    {isLoadingCrops ? "Loading crops..." : "Select a crop"}
                  </option>
                  {crops.map((crop) => (
                    <option key={crop._id} value={crop._id}>
                      {crop.name}
                      {crop.category ? ` — ${crop.category}` : ""}
                    </option>
                  ))}
                </select>
                <FieldError
                  id="crop-error"
                  message={showError("cropId") ? errors.cropId : undefined}
                />
                {cropsError && (
                  <div
                    className="flex items-start gap-2 text-sm text-red-600"
                    role="alert"
                  >
                    <p className="flex-1">{cropsError}</p>
                    <button
                      type="button"
                      onClick={() => setCropsReloadKey((key) => key + 1)}
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
                    >
                      <RotateCcw size={14} />
                      Retry
                    </button>
                  </div>
                )}
                {!cropsError && !isLoadingCrops && crops.length === 0 && (
                  <p className="text-sm text-[#6b675c]">
                    No active crops are available yet. Please ask an admin to
                    add crops first.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="batch-title" className={labelClass}>
                  Batch Title <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="batch-title"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  onBlur={() => markTouched("title")}
                  placeholder="e.g. Rajshahi Fresh Himsagar Mango — June Harvest"
                  aria-invalid={showError("title")}
                  aria-describedby={
                    showError("title") ? "title-error" : undefined
                  }
                  className={fieldClass(showError("title"))}
                />
                <FieldError
                  id="title-error"
                  message={showError("title") ? errors.title : undefined}
                />
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <label htmlFor="crop-image" className={labelClass}>
                Crop Image URL <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="crop-image"
                type="url"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                onBlur={() => markTouched("image")}
                placeholder="https://example.com/mango-harvest.jpg"
                aria-invalid={showError("image")}
                aria-describedby={
                  showError("image") ? "image-error" : "image-hint"
                }
                className={fieldClass(showError("image"))}
              />
              {showError("image") ? (
                <FieldError id="image-error" message={errors.image} />
              ) : (
                <p id="image-hint" className="text-sm text-[#6b675c]">
                  A direct http(s) link to the harvest photo shown on the
                  marketplace.
                </p>
              )}
              <ImagePreview key={image} url={image} />
            </div>
          </section>

          {/* Harvest information */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-[#25324A]">
              <CalendarDays size={19} className="text-[#B65F45]" />
              Harvest Information
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="district" className={labelClass}>
                  District <span className="text-[#B65F45]">*</span>
                </label>
                <select
                  id="district"
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                  onBlur={() => markTouched("district")}
                  aria-invalid={showError("district")}
                  aria-describedby={
                    showError("district") ? "district-error" : undefined
                  }
                  className={`${fieldClass(showError("district"))} appearance-none ${
                    district ? "" : "text-[#9a9584]"
                  }`}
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
                <FieldError
                  id="district-error"
                  message={showError("district") ? errors.district : undefined}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="harvest-date" className={labelClass}>
                  Harvest Date <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="harvest-date"
                  type="date"
                  min={todayString}
                  value={harvestDate}
                  onChange={(event) => setHarvestDate(event.target.value)}
                  onBlur={() => markTouched("harvestDate")}
                  aria-invalid={showError("harvestDate")}
                  aria-describedby={
                    showError("harvestDate") ? "harvest-date-error" : undefined
                  }
                  className={fieldClass(showError("harvestDate"))}
                />
                <FieldError
                  id="harvest-date-error"
                  message={
                    showError("harvestDate") ? errors.harvestDate : undefined
                  }
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="total-kg" className={labelClass}>
                  Total Harvest Quantity (kg){" "}
                  <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="total-kg"
                  type="number"
                  min={1}
                  step={1}
                  value={totalKg}
                  onChange={(event) => setTotalKg(event.target.value)}
                  onBlur={() => markTouched("totalKg")}
                  placeholder="e.g. 2000"
                  aria-invalid={showError("totalKg")}
                  aria-describedby={
                    showError("totalKg") ? "total-kg-error" : undefined
                  }
                  className={fieldClass(showError("totalKg"))}
                />
                <FieldError
                  id="total-kg-error"
                  message={showError("totalKg") ? errors.totalKg : undefined}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="available-kg" className={labelClass}>
                  Available Quantity (kg)
                </label>
                <input
                  id="available-kg"
                  type="text"
                  value={availablePreview}
                  placeholder="Equals total quantity"
                  disabled
                  readOnly
                  aria-describedby="available-hint"
                  className={fieldClass(false)}
                />
                <p id="available-hint" className="text-sm text-[#6b675c]">
                  Starts equal to the total quantity and decreases as orders are
                  confirmed. Set automatically by the server.
                </p>
              </div>
            </div>
          </section>

          {/* Pricing and orders */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-[#25324A]">
              <Tag size={19} className="text-[#B65F45]" />
              Pricing and Orders
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              <div className="space-y-2">
                <label htmlFor="price-per-kg" className={labelClass}>
                  Price per kg (BDT) <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="price-per-kg"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={pricePerKg}
                  onChange={(event) => setPricePerKg(event.target.value)}
                  onBlur={() => markTouched("pricePerKg")}
                  placeholder="e.g. 120"
                  aria-invalid={showError("pricePerKg")}
                  aria-describedby={
                    showError("pricePerKg") ? "price-error" : undefined
                  }
                  className={fieldClass(showError("pricePerKg"))}
                />
                <FieldError
                  id="price-error"
                  message={
                    showError("pricePerKg") ? errors.pricePerKg : undefined
                  }
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="min-order-kg" className={labelClass}>
                  Minimum Order (kg) <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="min-order-kg"
                  type="number"
                  min={1}
                  step={1}
                  value={minOrderKg}
                  onChange={(event) => setMinOrderKg(event.target.value)}
                  onBlur={() => markTouched("minOrderKg")}
                  placeholder="e.g. 5"
                  aria-invalid={showError("minOrderKg")}
                  aria-describedby={
                    showError("minOrderKg") ? "min-order-error" : undefined
                  }
                  className={fieldClass(showError("minOrderKg"))}
                />
                <FieldError
                  id="min-order-error"
                  message={
                    showError("minOrderKg") ? errors.minOrderKg : undefined
                  }
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="delivery-charge" className={labelClass}>
                  Delivery Charge (BDT)
                </label>
                <input
                  id="delivery-charge"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={deliveryCharge}
                  onChange={(event) => setDeliveryCharge(event.target.value)}
                  onBlur={() => markTouched("deliveryCharge")}
                  placeholder="0"
                  aria-invalid={showError("deliveryCharge")}
                  aria-describedby={
                    showError("deliveryCharge")
                      ? "delivery-error"
                      : "delivery-hint"
                  }
                  className={fieldClass(showError("deliveryCharge"))}
                />
                {showError("deliveryCharge") ? (
                  <FieldError
                    id="delivery-error"
                    message={errors.deliveryCharge}
                  />
                ) : (
                  <p id="delivery-hint" className="text-sm text-[#6b675c]">
                    0 means free delivery.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Additional information */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-[#25324A]">
              <Info size={19} className="text-[#B65F45]" />
              Additional Information
            </h2>

            <div className="mt-5 space-y-5">
              <div className="space-y-2">
                <label htmlFor="farm-name" className={labelClass}>
                  Farm / Group Name
                </label>
                <input
                  id="farm-name"
                  type="text"
                  value={user?.farmName?.trim() || ""}
                  placeholder="Not set on your profile"
                  disabled
                  readOnly
                  aria-describedby="farm-hint"
                  className={fieldClass(false)}
                />
                <p
                  id="farm-hint"
                  className="flex items-start gap-1.5 text-sm text-[#6b675c]"
                >
                  <Tractor size={15} className="mt-0.5 shrink-0" />
                  Taken automatically from your operator profile when the
                  harvest is published.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="description" className={labelClass}>
                  Description <span className="text-[#B65F45]">*</span>
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  onBlur={() => markTouched("description")}
                  placeholder="Variety, quality, farming practices, harvest notes..."
                  rows={4}
                  aria-invalid={showError("description")}
                  aria-describedby={
                    showError("description") ? "description-error" : undefined
                  }
                  className={`${fieldClass(showError("description"))} resize-none`}
                />
                <FieldError
                  id="description-error"
                  message={
                    showError("description") ? errors.description : undefined
                  }
                />
              </div>
            </div>
          </section>
        </fieldset>

        {/* Submit */}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting || !isVerified || !!successMessage}
            className="h-12 bg-[#25324A] px-8 text-base font-semibold text-white hover:bg-[#B65F45]"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="animate-spin" />
                Publishing harvest...
              </>
            ) : (
              <>
                <PackagePlus size={18} />
                Publish Harvest
              </>
            )}
          </Button>
          <Link
            href="/dashboard/operator/batches"
            className="font-semibold text-[#B65F45] underline-offset-4 hover:underline"
          >
            Cancel — back to My Batches
          </Link>
        </div>
      </form>
    </div>
  )
}
