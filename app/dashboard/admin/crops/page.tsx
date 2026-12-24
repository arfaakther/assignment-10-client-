"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  Sprout,
  Trash2,
  Upload,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminApiError, adminFetch, type Pagination } from "@/lib/admin-api"
import { uploadImageToImgBB } from "@/lib/imgbb-upload"
import { useToast } from "@/lib/toast"

// Same Express backend origin pattern used across the project
// (only needed to resolve relative crop image paths).
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// One crop as returned by the admin crops endpoints.
// The crop schema has no "unit" field — these are all the fields there are.
interface AdminCrop {
  _id: string
  name?: string
  category?: string
  image?: string
  season?: string
  description?: string
  isActive?: boolean
  createdAt?: string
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

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

// Small preview of the entered crop image URL.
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
      className="h-32 w-full rounded-lg border border-[#e8e2d8] object-cover"
    />
  )
}

// ---------------------------------------------------------------------------
// Add / Edit crop modal form
// ---------------------------------------------------------------------------

function CropFormModal({
  crop,
  categories,
  onClose,
  onSaved,
}: {
  // null = creating a new crop, otherwise editing this crop
  crop: AdminCrop | null
  categories: string[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const router = useRouter()
  const isEditing = crop !== null

  const [name, setName] = useState(crop?.name ?? "")
  const [category, setCategory] = useState(crop?.category ?? "")
  const [season, setSeason] = useState(crop?.season ?? "")
  const [image, setImage] = useState(crop?.image ?? "")
  // ImgBB file upload (optional alternative to pasting an image URL).
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [imageUploadError, setImageUploadError] = useState("")
  const [description, setDescription] = useState(crop?.description ?? "")
  const [isActive, setIsActive] = useState(crop?.isActive ?? true)

  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState("")

  function markTouched(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }))
  }

  const errors = {
    name: !name.trim()
      ? "Please enter a crop name."
      : name.trim().length > 100
        ? "Crop name is too long (max 100 characters)."
        : "",
    category: !category.trim()
      ? "Please enter a category."
      : category.trim().length > 100
        ? "Category is too long (max 100 characters)."
        : "",
    season: !season.trim()
      ? "Please enter a season."
      : season.trim().length > 50
        ? "Season is too long (max 50 characters)."
        : "",
    image: !image.trim()
      ? "Please enter a crop image URL."
      : !isHttpUrl(image.trim())
        ? "Please enter a valid image URL starting with http:// or https://."
        : image.trim().length > 2048
          ? "Image URL is too long."
          : "",
    description: !description.trim()
      ? "Please enter a description."
      : description.trim().length > 2000
        ? "Description is too long (max 2000 characters)."
        : "",
  }

  function showError(field: keyof typeof errors): boolean {
    return Boolean(errors[field]) && (touched[field] || submitAttempted)
  }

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
    if (isSaving || isUploadingImage) return
    setSubmitAttempted(true)
    setFormError("")
    if (Object.values(errors).some(Boolean)) return

    setIsSaving(true)
    try {
      const body = {
        name: name.trim(),
        category: category.trim(),
        season: season.trim(),
        image: image.trim(),
        description: description.trim(),
        isActive,
      }

      if (isEditing) {
        await adminFetch(`/api/crops/${crop._id}`, { method: "PATCH", body })
        onSaved(`Crop "${body.name}" updated successfully.`)
      } else {
        await adminFetch("/api/crops", { method: "POST", body })
        onSaved(`Crop "${body.name}" created successfully.`)
      }
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        router.replace("/login?callbackURL=/dashboard/admin/crops")
        return
      }
      setFormError(
        error instanceof AdminApiError
          ? error.message
          : "Something went wrong. Please try again."
      )
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#25324A]/60 p-4"
      onClick={() => {
        if (!isSaving && !isUploadingImage) onClose()
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-form-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="crop-form-title" className="text-lg font-bold text-[#25324A]">
            {isEditing ? "Edit Crop" : "Add New Crop"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isUploadingImage}
            aria-label="Close crop form"
            className="rounded-lg p-1 text-[#6b675c] transition hover:bg-[#F4F1EA] hover:text-[#25324A] disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        <p className="mt-1 text-sm text-[#6b675c]">
          {isEditing
            ? "Update the crop details below. The crop ID never changes."
            : "New crops can be picked by operators when creating harvest batches."}
        </p>

        {formError && (
          <p
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            role="alert"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="crop-name" className={labelClass}>
                Crop Name <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="crop-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => markTouched("name")}
                placeholder="e.g. Himsagar Mango"
                disabled={isSaving}
                aria-invalid={showError("name")}
                aria-describedby={
                  showError("name") ? "crop-name-error" : undefined
                }
                className={fieldClass(showError("name"))}
              />
              <FieldError
                id="crop-name-error"
                message={showError("name") ? errors.name : undefined}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="crop-category" className={labelClass}>
                Category <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="crop-category"
                type="text"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                onBlur={() => markTouched("category")}
                placeholder="e.g. Fruits"
                list="crop-categories"
                disabled={isSaving}
                aria-invalid={showError("category")}
                aria-describedby={
                  showError("category") ? "crop-category-error" : undefined
                }
                className={fieldClass(showError("category"))}
              />
              <datalist id="crop-categories">
                {categories.map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
              <FieldError
                id="crop-category-error"
                message={showError("category") ? errors.category : undefined}
              />
            </div>
          </div>

          <div className="space-y-2">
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
              placeholder="https://example.com/crop.jpg"
              disabled={isSaving || isUploadingImage}
              aria-invalid={showError("image")}
              aria-describedby={
                showError("image") ? "crop-image-error" : "crop-image-hint"
              }
              className={fieldClass(showError("image"))}
            />
            <div className="flex items-center gap-3">
              <label
                htmlFor="crop-image-file"
                className={`inline-flex items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 py-2 text-sm font-medium text-[#25324A] transition hover:border-[#B65F45] hover:text-[#B65F45] ${
                  isSaving || isUploadingImage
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
                id="crop-image-file"
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="sr-only"
                disabled={isSaving || isUploadingImage}
                onChange={handleImageFileChange}
              />
              <span className="text-sm text-[#6b675c]">
                PNG, JPEG, GIF, or WebP — up to 5 MB.
              </span>
            </div>
            <FieldError id="crop-image-upload-error" message={imageUploadError} />
            {showError("image") ? (
              <FieldError id="crop-image-error" message={errors.image} />
            ) : (
              <p id="crop-image-hint" className="text-sm text-[#6b675c]">
                Paste a direct http(s) image link, or upload a file above
                to host it and fill this link in.
              </p>
            )}
            <ImagePreview key={image} url={image} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="crop-season" className={labelClass}>
                Season <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="crop-season"
                type="text"
                value={season}
                onChange={(event) => setSeason(event.target.value)}
                onBlur={() => markTouched("season")}
                placeholder="e.g. Summer"
                disabled={isSaving}
                aria-invalid={showError("season")}
                aria-describedby={
                  showError("season") ? "crop-season-error" : undefined
                }
                className={fieldClass(showError("season"))}
              />
              <FieldError
                id="crop-season-error"
                message={showError("season") ? errors.season : undefined}
              />
            </div>

            <div className="space-y-2">
              <span className={labelClass} id="crop-active-label">
                Status
              </span>
              <label className="flex h-[46px] cursor-pointer items-center gap-2.5 rounded-lg border border-[#d8d2c4] bg-white px-4 text-sm font-medium text-[#25324A]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                  disabled={isSaving}
                  aria-labelledby="crop-active-label"
                  className="h-4 w-4 rounded border-[#d8d2c4] accent-[#25324A]"
                />
                Active (visible to operators and buyers)
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="crop-description" className={labelClass}>
              Description <span className="text-[#B65F45]">*</span>
            </label>
            <textarea
              id="crop-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              onBlur={() => markTouched("description")}
              placeholder="Short description of this crop..."
              rows={3}
              disabled={isSaving}
              aria-invalid={showError("description")}
              aria-describedby={
                showError("description") ? "crop-description-error" : undefined
              }
              className={`${fieldClass(showError("description"))} resize-none`}
            />
            <FieldError
              id="crop-description-error"
              message={
                showError("description") ? errors.description : undefined
              }
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isUploadingImage}
              className="h-11 rounded-lg border border-[#d8d2c4] px-4 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA] disabled:opacity-50"
            >
              Cancel
            </button>
            <Button
              type="submit"
              size="lg"
              disabled={isSaving || isUploadingImage}
              className="h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
            >
              {isSaving ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Saving...
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Crop"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Crop list page
// ---------------------------------------------------------------------------

type PendingAction =
  { type: "toggle"; crop: AdminCrop } | { type: "delete"; crop: AdminCrop }

function CropRow({
  crop,
  onEdit,
  onToggle,
  onDelete,
}: {
  crop: AdminCrop
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = getImageSrc(crop.image)

  return (
    <div className="flex flex-col gap-4 p-5 transition hover:bg-[#F4F1EA]/60 lg:flex-row lg:items-center">
      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F1EA] text-[#B65F45]">
        {imageSrc && !imageError ? (
          // Plain <img>: crop images can come from any domain.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={crop.name ?? "Crop"}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Sprout size={26} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-[#25324A]">
            {crop.name?.trim() || "Unnamed crop"}
          </h3>
          {crop.isActive ? (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Active
            </span>
          ) : (
            <span className="rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-xs font-semibold text-[#6b675c]">
              Inactive
            </span>
          )}
        </div>
        <p className="mt-0.5 text-sm font-medium text-[#B65F45]">
          {crop.category?.trim() || "No category"}
          {crop.season?.trim() && (
            <span className="text-[#6b675c]"> · {crop.season}</span>
          )}
        </p>
        {crop.description?.trim() && (
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#6b675c]">
            {crop.description}
          </p>
        )}
        <p className="mt-1 text-sm text-[#6b675c]">
          Created {formatDate(crop.createdAt)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
        >
          <Pencil size={15} />
          Edit
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
        >
          <Power size={15} />
          {crop.isActive ? "Deactivate" : "Activate"}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
        >
          <Trash2 size={15} />
          Delete
        </button>
      </div>
    </div>
  )
}

export default function AdminCropsPage() {
  const router = useRouter()
  const toast = useToast()
  const [crops, setCrops] = useState<AdminCrop[]>([])
  const [allCategories, setAllCategories] = useState<string[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)

  const [formCrop, setFormCrop] = useState<AdminCrop | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState("")

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Category options from ALL crops (including inactive), once.
  useEffect(() => {
    let cancelled = false

    async function loadCategories() {
      try {
        const { data } = await adminFetch<AdminCrop[]>(
          "/api/crops/admin?limit=100"
        )
        if (cancelled || !Array.isArray(data)) return
        setAllCategories(
          Array.from(
            new Set(
              data
                .map((crop) => crop.category?.trim())
                .filter((value): value is string => Boolean(value))
            )
          ).sort((a, b) => a.localeCompare(b))
        )
      } catch {
        // Optional helper data — the filter simply stays on "All".
      }
    }

    loadCategories()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadCrops() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (debouncedSearch) params.set("search", debouncedSearch)
        if (categoryFilter) params.set("category", categoryFilter)
        if (statusFilter) params.set("isActive", statusFilter)

        const { data, pagination: pageInfo } = await adminFetch<AdminCrop[]>(
          `/api/crops/admin?${params.toString()}`
        )
        if (cancelled) return
        setCrops(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/crops")
          return
        }
        setCrops([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load crops. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadCrops()
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch, categoryFilter, statusFilter, reloadKey, router])

  function handleSaved(message: string) {
    setSuccessMessage(message)
    toast.success(message)
    setShowCreateForm(false)
    setFormCrop(null)
    setReloadKey((key) => key + 1)
  }

  async function confirmPendingAction() {
    if (!pendingAction || isConfirming) return
    setIsConfirming(true)
    setConfirmError("")
    try {
      let successText: string
      if (pendingAction.type === "toggle") {
        const nextActive = !pendingAction.crop.isActive
        await adminFetch(`/api/crops/${pendingAction.crop._id}`, {
          method: "PATCH",
          body: { isActive: nextActive },
        })
        successText = nextActive
          ? `Crop "${pendingAction.crop.name}" activated. Operators can select it again for new harvests.`
          : `Crop "${pendingAction.crop.name}" deactivated. It is hidden from buyers and new harvests, but existing batches and orders are untouched.`
      } else {
        await adminFetch(`/api/crops/${pendingAction.crop._id}`, {
          method: "DELETE",
        })
        successText = `Crop "${pendingAction.crop.name}" deleted.`
      }
      setSuccessMessage(successText)
      toast.success(successText)
      setPendingAction(null)
      setReloadKey((key) => key + 1)
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        router.replace("/login?callbackURL=/dashboard/admin/crops")
        return
      }
      // e.g. deleting a referenced crop — the backend explains why.
      const message =
        error instanceof AdminApiError
          ? error.message
          : "Something went wrong. Please try again."
      setConfirmError(message)
      toast.error(message)
    } finally {
      setIsConfirming(false)
    }
  }

  const totalPages = pagination.totalPages
  const hasActiveFilters = Boolean(
    debouncedSearch || categoryFilter || statusFilter
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
            <Sprout size={28} className="text-[#B65F45]" />
            Crop Management
          </h1>
          <p className="mt-2 max-w-xl leading-6 text-[#6b675c]">
            Manage the crop catalog operators can create harvests from. Only
            active crops appear in the operator harvest form and the public
            marketplace.
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={() => setShowCreateForm(true)}
          className="h-11 bg-[#25324A] px-5 font-semibold text-white hover:bg-[#B65F45]"
        >
          <Plus size={18} />
          Add New Crop
        </Button>
      </div>

      {successMessage && (
        <div
          className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          role="status"
        >
          <CircleCheck size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{successMessage}</p>
        </div>
      )}

      {/* Search + filters */}
      <section
        aria-label="Search and filter crops"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_220px_200px]">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by crop name..."
              aria-label="Search crops by name"
              className={`${inputClass} pl-11`}
            />
          </div>
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by category"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All categories</option>
              {allCategories.map((value) => (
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
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by active status"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
            </select>
            <ChevronDown
              size={17}
              className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
            />
          </div>
        </div>
      </section>

      {/* States + list */}
      {isLoading ? (
        <div
          className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
          aria-hidden="true"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-4 border-b border-[#e8e2d8] p-5 last:border-b-0"
            >
              <div className="h-16 w-20 rounded-xl bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-9 w-44 rounded-lg bg-[#25324A]/10" />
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
            Couldn&apos;t load crops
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
      ) : crops.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Sprout size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No crops found
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {hasActiveFilters
              ? "No crops match your search and filters. Try different keywords or statuses."
              : "No crops exist yet. Add the first crop so operators can create harvests from it."}
          </p>
          <Button
            type="button"
            size="lg"
            onClick={() => setShowCreateForm(true)}
            className="mt-6 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
          >
            <Plus size={18} />
            Add New Crop
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "crop" : "crops"} found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {crops.map((crop) => (
              <CropRow
                key={crop._id}
                crop={crop}
                onEdit={() => {
                  setSuccessMessage("")
                  setFormCrop(crop)
                }}
                onToggle={() => {
                  setSuccessMessage("")
                  setConfirmError("")
                  setPendingAction({ type: "toggle", crop })
                }}
                onDelete={() => {
                  setSuccessMessage("")
                  setConfirmError("")
                  setPendingAction({ type: "delete", crop })
                }}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Crop pages"
              className="flex flex-wrap items-center justify-center gap-4"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition disabled:cursor-not-allowed disabled:opacity-50"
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
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-4 font-semibold text-[#25324A] transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight size={17} />
              </button>
            </nav>
          )}
        </>
      )}

      {/* Add / Edit modal */}
      {(showCreateForm || formCrop) && (
        <CropFormModal
          key={formCrop?._id ?? "new"}
          crop={formCrop}
          categories={allCategories}
          onClose={() => {
            setShowCreateForm(false)
            setFormCrop(null)
          }}
          onSaved={handleSaved}
        />
      )}

      {/* Activate/Deactivate + Delete confirmation */}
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
            aria-labelledby="crop-action-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="crop-action-title"
              className="text-lg font-bold text-[#25324A]"
            >
              {pendingAction.type === "delete"
                ? "Delete this crop?"
                : pendingAction.crop.isActive
                  ? "Deactivate this crop?"
                  : "Activate this crop?"}
            </h2>
            <p className="mt-3 leading-6 text-[#6b675c]">
              {pendingAction.type === "delete" ? (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.crop.name}
                  </span>{" "}
                  will be permanently deleted. This is only possible when no
                  harvest batches reference it — otherwise the server will block
                  the deletion and suggest deactivation instead.
                </>
              ) : pendingAction.crop.isActive ? (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.crop.name}
                  </span>{" "}
                  will be hidden from buyers and removed from the
                  operator&apos;s new-harvest crop list. Existing harvest
                  batches and orders will not be changed or deleted.
                </>
              ) : (
                <>
                  <span className="font-semibold text-[#25324A]">
                    {pendingAction.crop.name}
                  </span>{" "}
                  will become available again for operators creating new
                  harvests and for buyers on the marketplace.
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
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPendingAction}
                disabled={isConfirming}
                className={`inline-flex h-11 items-center gap-2 rounded-lg px-4 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  pendingAction.type === "delete"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#25324A] hover:bg-[#B65F45]"
                }`}
              >
                {isConfirming ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : pendingAction.type === "delete" ? (
                  "Delete Crop"
                ) : pendingAction.crop.isActive ? (
                  "Deactivate Crop"
                ) : (
                  "Activate Crop"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
