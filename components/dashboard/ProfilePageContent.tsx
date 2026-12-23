"use client"

import { useState } from "react"
import {
  AlertCircle,
  BadgeCheck,
  CircleCheck,
  Clock,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Tractor,
  UserRound,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/dashboard/UserAvatar"
import { authClient, useSession } from "@/lib/auth-client"
import { useToast } from "@/lib/toast"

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

function formatDate(value: Date | string | undefined): string {
  if (!value) return "—"
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

// Preview of the entered profile image URL.
function ImagePreview({ url }: { url: string }) {
  const [imageError, setImageError] = useState(false)
  if (!isHttpUrl(url.trim()) || imageError) return null

  return (
    // Plain <img>: profile images can come from any domain.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url.trim()}
      alt="Profile image preview"
      onError={() => setImageError(true)}
      className="h-28 w-28 rounded-full border border-[#e8e2d8] object-cover"
    />
  )
}

// Shared profile page content for the buyer and operator dashboards.
// Mirrors the Admin Profile page design exactly; role/verification
// badges are derived from the real session user.
export function ProfilePageContent() {
  const toast = useToast()
  const { data: sessionData, isPending, refetch } = useSession()
  const user = sessionData?.user ?? null

  // Form values are initialized from the session once per user id
  // (render-adjustment pattern — no effect needed).
  const [initializedForUserId, setInitializedForUserId] = useState<
    string | null
  >(null)
  const [name, setName] = useState("")
  const [image, setImage] = useState("")
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [district, setDistrict] = useState("")
  // Operator-only field (farm/group name) — preserved and editable here.
  const [farmName, setFarmName] = useState("")

  if (user && initializedForUserId !== user.id) {
    setInitializedForUserId(user.id)
    setName(user.name ?? "")
    setImage(user.image ?? "")
    setPhone(user.phone ?? "")
    setAddress(user.address ?? "")
    setFarmName(user.farmName ?? "")
    setDistrict(
      user.district && districts.includes(user.district) ? user.district : ""
    )
  }

  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  function markTouched(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }))
  }

  const errors = {
    name: !name.trim()
      ? "Please enter your full name."
      : name.trim().length > 100
        ? "Full name is too long (max 100 characters)."
        : "",
    image:
      image.trim() && !isHttpUrl(image.trim())
        ? "Please enter a valid image URL starting with http:// or https://."
        : image.trim().length > 2048
          ? "Image URL is too long."
          : "",
    phone:
      phone.trim() && phone.trim().length < 6
        ? "Please enter a valid phone number."
        : phone.trim().length > 30
          ? "Phone number is too long."
          : "",
    address: address.trim().length > 500 ? "Address is too long." : "",
    farmName:
      farmName.trim().length > 100
        ? "Farm / group name is too long (max 100 characters)."
        : "",
    district:
      district && !districts.includes(district)
        ? "Please select a valid district."
        : "",
  }

  function showError(field: keyof typeof errors): boolean {
    return Boolean(errors[field]) && (touched[field] || submitAttempted)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    setSubmitAttempted(true)
    setFormError("")
    setSuccessMessage("")
    if (Object.values(errors).some(Boolean)) {
      toast.warning("Please fix the highlighted fields, then try again.")
      return
    }

    setIsSaving(true)
    try {
      // Better Auth's own updateUser: session-scoped to the signed-in
      // user, and the backend hooks strip any attempt to change
      // privileged fields. We only ever send profile fields here —
      // never role, isVerified, or the user id. Farm name is sent for
      // operators only (their role-specific field).
      const { error } = await authClient.updateUser({
        name: name.trim(),
        image: image.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
        ...(district ? { district } : {}),
        ...(user?.role === "operator"
          ? { farmName: farmName.trim() || null }
          : {}),
      })

      if (error) {
        const message =
          "We couldn't update your profile. Please check the values and try again."
        setFormError(message)
        toast.error(message)
        return
      }

      // Refresh the session so the topbar/sidebar show the new values.
      await refetch()
      const successText = "Your profile has been updated successfully."
      setSuccessMessage(successText)
      toast.success(successText)
    } catch {
      const message =
        "We couldn't connect to the server to save your profile. Please check your connection and try again."
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  // The role layouts already gate access; this covers the brief
  // session-loading moment (and keeps hooks above consistent).
  if (isPending || !user) {
    return (
      <div
        className="mx-auto w-full max-w-4xl animate-pulse space-y-6"
        aria-hidden="true"
      >
        <div className="h-40 rounded-2xl bg-[#25324A]/10" />
        <div className="h-80 rounded-2xl bg-[#25324A]/10" />
      </div>
    )
  }

  const isOperator = user.role === "operator"

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <UserRound size={28} className="text-[#B65F45]" />
          My Profile
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Your account information. You can update your own profile details
          below.
        </p>
      </div>

      {/* Profile summary */}
      <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <UserAvatar user={user} className="h-20 w-20 shrink-0 text-2xl" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold break-words text-[#25324A]">
              {user.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-[#6b675c]">
              <Mail size={15} className="shrink-0" />
              <span className="break-all">{user.email}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {user.role === "admin" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                  <ShieldCheck size={13} />
                  Admin
                </span>
              ) : isOperator ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  <Tractor size={13} />
                  Operator
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <UserRound size={13} />
                  Buyer
                </span>
              )}

              {/* Operator verification status (read-only, from session) */}
              {isOperator &&
                (user.isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <BadgeCheck size={13} />
                    Verified operator
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    <Clock size={13} />
                    Not verified
                  </span>
                ))}

              {user.emailVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <BadgeCheck size={13} />
                  Email verified
                </span>
              )}
            </div>
          </div>
        </div>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-[#F4F1EA] p-4">
            <dt className="flex items-center gap-1.5 font-semibold text-[#25324A]">
              <Phone size={15} className="text-[#B65F45]" />
              Phone
            </dt>
            <dd className="mt-1 break-words text-[#6b675c]">
              {user.phone?.trim() || "Not provided"}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F4F1EA] p-4">
            <dt className="flex items-center gap-1.5 font-semibold text-[#25324A]">
              <MapPin size={15} className="text-[#B65F45]" />
              District
            </dt>
            <dd className="mt-1 break-words text-[#6b675c]">
              {user.district?.trim() || "Not provided"}
            </dd>
          </div>
          {isOperator && (
            <div className="rounded-xl bg-[#F4F1EA] p-4">
              <dt className="flex items-center gap-1.5 font-semibold text-[#25324A]">
                <Tractor size={15} className="text-[#B65F45]" />
                Farm / Group
              </dt>
              <dd className="mt-1 break-words text-[#6b675c]">
                {user.farmName?.trim() || "Not provided"}
              </dd>
            </div>
          )}
          <div className="rounded-xl bg-[#F4F1EA] p-4">
            <dt className="font-semibold text-[#25324A]">Address</dt>
            <dd className="mt-1 break-words text-[#6b675c]">
              {user.address?.trim() || "Not provided"}
            </dd>
          </div>
          <div className="rounded-xl bg-[#F4F1EA] p-4">
            <dt className="font-semibold text-[#25324A]">Account created</dt>
            <dd className="mt-1 text-[#6b675c]">
              {formatDate(user.createdAt)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Edit form */}
      <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-bold text-[#25324A]">Edit Profile</h2>
        <p className="mt-1 text-sm leading-6 text-[#6b675c]">
          Only your own profile can be edited here. Your role and verification
          status are managed securely on the server and cannot be changed from
          this page.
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
        {successMessage && (
          <p
            className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700"
            role="status"
          >
            <CircleCheck size={16} className="mt-0.5 shrink-0" />
            {successMessage}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="profile-name" className={labelClass}>
                Full Name <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => markTouched("name")}
                placeholder="Your full name"
                autoComplete="name"
                disabled={isSaving}
                aria-invalid={showError("name")}
                aria-describedby={
                  showError("name") ? "profile-name-error" : undefined
                }
                className={fieldClass(showError("name"))}
              />
              <FieldError
                id="profile-name-error"
                message={showError("name") ? errors.name : undefined}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="profile-district" className={labelClass}>
                District
              </label>
              <select
                id="profile-district"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                onBlur={() => markTouched("district")}
                disabled={isSaving}
                aria-invalid={showError("district")}
                aria-describedby={
                  showError("district")
                    ? "profile-district-error"
                    : "profile-district-hint"
                }
                className={`${fieldClass(showError("district"))} ${
                  district ? "" : "text-[#9a9584]"
                }`}
              >
                <option value="">Not provided</option>
                {districts.map((districtName) => (
                  <option key={districtName} value={districtName}>
                    {districtName}
                  </option>
                ))}
              </select>
              {showError("district") ? (
                <FieldError
                  id="profile-district-error"
                  message={errors.district}
                />
              ) : (
                <p
                  id="profile-district-hint"
                  className="text-sm text-[#6b675c]"
                >
                  Leave unselected to keep your current district.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="profile-image" className={labelClass}>
              Profile Image URL
            </label>
            <input
              id="profile-image"
              type="url"
              value={image}
              onChange={(event) => setImage(event.target.value)}
              onBlur={() => markTouched("image")}
              placeholder="https://example.com/your-photo.jpg"
              disabled={isSaving}
              aria-invalid={showError("image")}
              aria-describedby={
                showError("image")
                  ? "profile-image-error"
                  : "profile-image-hint"
              }
              className={fieldClass(showError("image"))}
            />
            {showError("image") ? (
              <FieldError id="profile-image-error" message={errors.image} />
            ) : (
              <p id="profile-image-hint" className="text-sm text-[#6b675c]">
                A direct http(s) image link. Leave empty to remove your photo
                (initials will be shown instead).
              </p>
            )}
            <ImagePreview key={image} url={image} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="profile-phone" className={labelClass}>
                Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                onBlur={() => markTouched("phone")}
                placeholder="+880 1XXXXXXXXX"
                autoComplete="tel"
                disabled={isSaving}
                aria-invalid={showError("phone")}
                aria-describedby={
                  showError("phone") ? "profile-phone-error" : undefined
                }
                className={fieldClass(showError("phone"))}
              />
              <FieldError
                id="profile-phone-error"
                message={showError("phone") ? errors.phone : undefined}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="profile-email" className={labelClass}>
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                readOnly
                aria-describedby="profile-email-hint"
                className={fieldClass(false)}
              />
              <p id="profile-email-hint" className="text-sm text-[#6b675c]">
                Email is your login address and cannot be changed here.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="profile-address" className={labelClass}>
              Address
            </label>
            <textarea
              id="profile-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              onBlur={() => markTouched("address")}
              placeholder="House, road, area..."
              autoComplete="street-address"
              rows={2}
              disabled={isSaving}
              aria-invalid={showError("address")}
              aria-describedby={
                showError("address") ? "profile-address-error" : undefined
              }
              className={`${fieldClass(showError("address"))} resize-none`}
            />
            <FieldError
              id="profile-address-error"
              message={showError("address") ? errors.address : undefined}
            />
          </div>

          {isOperator && (
            <div className="space-y-2">
              <label htmlFor="profile-farm-name" className={labelClass}>
                Farm / Group Name
              </label>
              <input
                id="profile-farm-name"
                type="text"
                value={farmName}
                onChange={(event) => setFarmName(event.target.value)}
                onBlur={() => markTouched("farmName")}
                placeholder="e.g. Green Valley Farmers Group"
                disabled={isSaving}
                aria-invalid={showError("farmName")}
                aria-describedby={
                  showError("farmName")
                    ? "profile-farm-error"
                    : "profile-farm-hint"
                }
                className={fieldClass(showError("farmName"))}
              />
              {showError("farmName") ? (
                <FieldError
                  id="profile-farm-error"
                  message={errors.farmName}
                />
              ) : (
                <p id="profile-farm-hint" className="text-sm text-[#6b675c]">
                  Shown on your harvest batches. Leave empty to remove it.
                </p>
              )}
            </div>
          )}

          <div className="pt-1">
            <Button
              type="submit"
              size="lg"
              disabled={isSaving}
              className="h-12 bg-[#25324A] px-8 font-semibold text-white hover:bg-[#B65F45]"
            >
              {isSaving ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Profile"
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
