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
  Pencil,
  RotateCcw,
  Sprout,
  Tag,
  Tractor,
  Upload,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { getAuthToken, useSession } from "@/lib/auth-client"
import { uploadImageToImgBB } from "@/lib/imgbb-upload"
import { useToast } from "@/lib/toast"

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

// Prefilled values for edit mode (numbers already parsed by the caller).
export interface BatchFormInitialValues {
  cropId: string
  title: string
  description: string
  image: string
  district: string
  harvestDate: string // yyyy-mm-dd
  totalKg: number
  minOrderKg: number
  pricePerKg: number
  deliveryCharge: number
}

interface BatchFormProps {
  mode: "create" | "edit"
  // Required in edit mode — the batch being updated (PATCH /:id).
  batchId?: string
  initialValues?: BatchFormInitialValues
  // Edit mode: quantity already sold (totalKg - availableKg) and still
  // reserved by pending orders. The new total can never go below either.
  soldKg?: number
  reservedKg?: number
}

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

// Shared create/edit harvest-batch form. Create mode posts the full
// payload to POST /api/batches; edit mode prefills from an existing
// open batch and PATCHes only the fields that actually changed, so an
// unchanged (possibly since-deactivated) crop is never resent.
// operatorId/farmName/availableKg/status are always decided on the
// server — never sent from this form (edit sends no status at all).
export function BatchForm({
  mode,
  batchId,
  initialValues,
  soldKg = 0,
  reservedKg = 0,
}: BatchFormProps) {
  const isEdit = mode === "edit"
  const toast = useToast()
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null
  const isVerified = user?.isVerified === true

  // Form values (prefilled in edit mode; the edit page only mounts this
  // form after the batch has loaded).
  const [cropId, setCropId] = useState(initialValues?.cropId ?? "")
  const [title, setTitle] = useState(initialValues?.title ?? "")
  const [image, setImage] = useState(initialValues?.image ?? "")
  // ImgBB file upload (optional alternative to pasting an image URL).
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [imageUploadError, setImageUploadError] = useState("")
  const [district, setDistrict] = useState(initialValues?.district ?? "")
  const [harvestDate, setHarvestDate] = useState(
    initialValues?.harvestDate ?? ""
  )
  const [totalKg, setTotalKg] = useState(
    initialValues ? String(initialValues.totalKg) : ""
  )
  const [pricePerKg, setPricePerKg] = useState(
    initialValues ? String(initialValues.pricePerKg) : ""
  )
  const [minOrderKg, setMinOrderKg] = useState(
    initialValues ? String(initialValues.minOrderKg) : ""
  )
  const [deliveryCharge, setDeliveryCharge] = useState(
    initialValues ? String(initialValues.deliveryCharge) : "0"
  )
  const [description, setDescription] = useState(
    initialValues?.description ?? ""
  )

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
  // Edit mode: sold + reserved stock is committed — the total may never
  // drop below it (the backend enforces the same rule and rejects).
  const committedKg = soldKg + reservedKg
  // An unchanged original harvest date stays valid in edit mode even if
  // the day has since arrived; a NEW date must not be in the past.
  const harvestDateUnchanged =
    isEdit && harvestDate === (initialValues?.harvestDate ?? "")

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
      : harvestDate < todayString && !harvestDateUnchanged
        ? "Harvest date cannot be in the past."
        : "",
    totalKg:
      !Number.isInteger(totalKgValue) || totalKgValue <= 0
        ? "Please enter a whole-number total quantity greater than 0."
        : isEdit &&
            Number.isInteger(totalKgValue) &&
            totalKgValue < committedKg
          ? `Total quantity cannot be less than the quantity already sold or reserved (${committedKg} kg).`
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
  // Available quantity: create mode starts equal to the total; edit mode
  // keeps the already-sold quantity deducted from the (new) total. The
  // server recalculates the real value on save either way.
  const availablePreview =
    Number.isInteger(totalKgValue) && totalKgValue > 0
      ? String(isEdit ? totalKgValue - soldKg : totalKgValue)
      : ""

  const callbackPath = isEdit
    ? `/dashboard/operator/my-batches/${batchId ?? ""}`
    : "/dashboard/operator/batches/new"

  // Upload the chosen file to ImgBB (via our backend) and fill the
  // existing image URL field with the hosted link, so saving/display
  // work exactly as before. Any failure is shown under the field and
  // never blocks the form — a pasted URL can still be used instead.
  async function handleImageFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]
    // Allow selecting the same file again after fixing a failed upload.
    event.target.value = ""
    if (!file || isUploadingImage) return

    setImageUploadError("")
    setIsUploadingImage(true)
    try {
      const uploadedUrl = await uploadImageToImgBB(file)
      setImage(uploadedUrl)
      markTouched("image")
    } catch (uploadError) {
      setImageUploadError(
        uploadError instanceof Error
          ? uploadError.message
          : "Image upload failed. Please try again."
      )
    } finally {
      setIsUploadingImage(false)
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || isUploadingImage || !isVerified) return

    setSubmitAttempted(true)
    setFormError("")
    setSuccessMessage("")
    if (hasAnyError) {
      toast.warning("Please fix the highlighted fields, then try again.")
      return
    }

    let succeeded = false
    setIsSubmitting(true)
    try {
      // Orders/batches APIs require the Better Auth JWT (Bearer token),
      // minted from the session cookie by the existing helper.
      const { data: tokenData, error: tokenError } = await getAuthToken()
      if (tokenError || !tokenData?.token) {
        router.push(
          `/login?callbackURL=${encodeURIComponent(callbackPath)}`
        )
        return
      }

      // Create sends ONLY the fields the backend validation accepts.
      // Edit sends only changed fields (see diff below). operatorId,
      // farmName, availableKg and status are always decided on the
      // server — never from this form.
      let response: Response
      if (isEdit) {
        const initial = initialValues as BatchFormInitialValues
        const changed: Record<string, unknown> = {}
        if (cropId !== initial.cropId) changed.cropId = cropId
        if (title.trim() !== initial.title) changed.title = title.trim()
        if (description.trim() !== initial.description)
          changed.description = description.trim()
        if (image.trim() !== initial.image) changed.image = image.trim()
        if (district !== initial.district) changed.district = district
        if (harvestDate !== initial.harvestDate)
          changed.harvestDate = harvestDate
        if (totalKgValue !== initial.totalKg) changed.totalKg = totalKgValue
        if (minOrderKgValue !== initial.minOrderKg)
          changed.minOrderKg = minOrderKgValue
        if (priceValue !== initial.pricePerKg)
          changed.pricePerKg = priceValue
        if (deliveryValue !== initial.deliveryCharge)
          changed.deliveryCharge = deliveryValue

        if (Object.keys(changed).length === 0) {
          const message =
            "You haven't changed anything yet. Edit a field, then save your changes."
          setFormError(message)
          toast.info(message)
          return
        }

        response = await fetch(
          `${API_BASE_URL}/api/batches/${encodeURIComponent(batchId ?? "")}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${tokenData.token}`,
            },
            body: JSON.stringify(changed),
          }
        )
      } else {
        response = await fetch(`${API_BASE_URL}/api/batches`, {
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
      }

      const json = (await response.json().catch(() => null)) as {
        success?: boolean
        message?: string
        data?: { _id?: string; title?: string }
      } | null

      if (!response.ok || !json || json.success !== true) {
        if (response.status === 401) {
          router.push(
            `/login?callbackURL=${encodeURIComponent(callbackPath)}`
          )
          return
        }
        if (response.status === 403 && !isEdit) {
          const message =
            "Only verified operator accounts can create harvests. Please ask an admin to verify your account, then try again."
          setFormError(message)
          toast.error(message)
          return
        }
        // Backend validation/business messages are written for operators
        // (e.g. inactive crop, sold-quantity or open-batch rules, and
        // in edit mode ownership errors) — surface them as-is.
        const message =
          typeof json?.message === "string" && json.message.trim()
            ? json.message
            : isEdit
              ? "We couldn't save these changes. Please review the form and try again."
              : "We couldn't create this harvest. Please review the form and try again."
        setFormError(message)
        toast.error(message)
        return
      }

      succeeded = true
      const successText = isEdit
        ? `Harvest "${json.data?.title?.trim() || title.trim()}" updated successfully! Redirecting to My Batches...`
        : `Harvest "${json.data?.title?.trim() || title.trim()}" created successfully! Redirecting to My Batches...`
      setSuccessMessage(successText)
      toast.success(successText)
      window.setTimeout(() => {
        router.replace("/dashboard/operator/batches")
      }, 1400)
    } catch {
      const message = isEdit
        ? "We couldn't connect to the server to save these changes. Please check your connection and try again."
        : "We couldn't connect to the server to create this harvest. Please check your connection and try again."
      setFormError(message)
      toast.error(message)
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
          {isEdit ? (
            <Pencil size={28} className="text-[#B65F45]" />
          ) : (
            <PackagePlus size={28} className="text-[#B65F45]" />
          )}
          {isEdit ? "Edit Harvest Batch" : "Create Harvest Batch"}
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          {isEdit
            ? "Update this harvest's details. Only open batches can be edited, and the total quantity can never drop below what's already sold or reserved."
            : "Publish an upcoming harvest for pre-order. It will appear on the public marketplace as soon as it is created."}
        </p>
        {isEdit && (
          <p className="mt-2 text-sm text-[#6b675c]">
            Already sold:{" "}
            <span className="font-semibold text-[#25324A]">
              {soldKg.toLocaleString("en-US")} kg
            </span>
            {reservedKg > 0 && (
              <>
                {" "}
                · Reserved by pending orders:{" "}
                <span className="font-semibold text-[#25324A]">
                  {reservedKg.toLocaleString("en-US")} kg
                </span>
              </>
            )}
          </p>
        )}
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
                  {/* Edit mode: keep the batch's current crop selectable
                      even if it is no longer in the active list. */}
                  {isEdit &&
                    cropId &&
                    !crops.some((crop) => crop._id === cropId) && (
                      <option value={cropId}>Current crop</option>
                    )}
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
                onChange={(event) => {
                  setImage(event.target.value)
                  setImageUploadError("")
                }}
                onBlur={() => markTouched("image")}
                placeholder="https://example.com/mango-harvest.jpg"
                disabled={isUploadingImage}
                aria-invalid={showError("image")}
                aria-describedby={
                  showError("image") ? "image-error" : "image-hint"
                }
                className={fieldClass(showError("image"))}
              />
              <div className="flex items-center gap-3">
                <label
                  htmlFor="batch-image-file"
                  className={`inline-flex items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 py-2 text-sm font-medium text-[#25324A] transition hover:border-[#B65F45] hover:text-[#B65F45] ${
                    isUploadingImage
                      ? "pointer-events-none opacity-60"
                      : "cursor-pointer"
                  }`}
                >
                  {isUploadingImage ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Upload size={16} />
                  )}
                  {isUploadingImage ? "Uploading..." : "Upload image"}
                </label>
                <input
                  id="batch-image-file"
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="sr-only"
                  disabled={isUploadingImage}
                  onChange={handleImageFileChange}
                />
                <span className="text-sm text-[#6b675c]">
                  PNG, JPEG, GIF, or WebP — up to 5 MB.
                </span>
              </div>
              <FieldError id="image-upload-error" message={imageUploadError} />
              {showError("image") ? (
                <FieldError id="image-error" message={errors.image} />
              ) : (
                <p id="image-hint" className="text-sm text-[#6b675c]">
                  Paste a direct http(s) link to the harvest photo, or
                  upload a file above to host it and fill this link in.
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
                  min={harvestDateUnchanged ? undefined : todayString}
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
                  min={isEdit ? committedKg : 1}
                  step={1}
                  value={totalKg}
                  onChange={(event) => setTotalKg(event.target.value)}
                  onBlur={() => markTouched("totalKg")}
                  placeholder="e.g. 2000"
                  aria-invalid={showError("totalKg")}
                  aria-describedby={
                    showError("totalKg")
                      ? "total-kg-error"
                      : isEdit
                        ? "total-kg-hint"
                        : undefined
                  }
                  className={fieldClass(showError("totalKg"))}
                />
                <FieldError
                  id="total-kg-error"
                  message={showError("totalKg") ? errors.totalKg : undefined}
                />
                {isEdit && !showError("totalKg") && (
                  <p id="total-kg-hint" className="text-sm text-[#6b675c]">
                    {soldKg.toLocaleString("en-US")} kg already sold
                    {reservedKg > 0 &&
                      ` and ${reservedKg.toLocaleString("en-US")} kg reserved by pending orders`}
                    {" "}— the total cannot go below{" "}
                    {committedKg.toLocaleString("en-US")} kg.
                  </p>
                )}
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
                  {isEdit
                    ? "Recalculated on save as the new total minus the quantity already sold. Set automatically by the server."
                    : "Starts equal to the total quantity and decreases as orders are confirmed. Set automatically by the server."}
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
            disabled={
              isSubmitting || isUploadingImage || !isVerified || !!successMessage
            }
            className="h-12 bg-[#25324A] px-8 text-base font-semibold text-white hover:bg-[#B65F45]"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="animate-spin" />
                {isEdit ? "Saving changes..." : "Publishing harvest..."}
              </>
            ) : isEdit ? (
              <>
                <Pencil size={18} />
                Save Changes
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
