"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  Check,
  ChevronDown,
  CircleCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  ShoppingBasket,
  Sprout,
  Tractor,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { signUpWithEmail, useSession } from "@/lib/auth-client"
import type { UserRole } from "@/lib/auth-client"
import { useToast } from "@/lib/toast"

// Same role -> dashboard mapping used in the Navbar and login page.
// Unknown/missing roles safely fall back to the buyer ("user") dashboard.
function getDashboardPath(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "/dashboard/operator"
    case "admin":
      return "/dashboard/admin"
    default:
      return "/dashboard/user"
  }
}

// All 64 districts of Bangladesh, shown in the district dropdown.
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

type AccountType = "buyer" | "operator"

interface FormErrors {
  fullName?: string
  email?: string
  password?: string
  phone?: string
  district?: string
  farmName?: string
}

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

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

// Placeholder shown while the session is loading (or an already
// signed-in user is being redirected to their dashboard), so the
// registration form never flashes for authenticated users.
function RegisterFallback() {
  return (
    <main
      className="bg-[#F4F1EA] px-4 py-10 sm:px-6 lg:py-16"
      aria-hidden="true"
    >
      <div className="mx-auto max-w-6xl animate-pulse rounded-3xl border border-[#e8e2d8] bg-white p-10">
        <div className="h-9 w-56 rounded bg-[#25324A]/10" />
        <div className="mt-4 h-4 w-72 max-w-full rounded bg-[#25324A]/10" />
        <div className="mt-10 h-12 w-full rounded-lg bg-[#25324A]/10" />
        <div className="mt-5 h-12 w-full rounded-lg bg-[#25324A]/10" />
        <div className="mt-6 h-12 w-full rounded-lg bg-[#25324A]/10" />
      </div>
    </main>
  )
}

// Turn backend (Better Auth) errors into short, friendly messages.
function getFriendlyErrorMessage(message?: string, code?: string): string {
  const text = (message ?? "").toLowerCase()

  if (code === "PASSWORD_TOO_SHORT" || text.includes("password too short")) {
    return "This password is too short. Please choose a longer password."
  }
  if (text.includes("already") || text.includes("exist")) {
    return "An account with this email already exists. Please log in instead."
  }
  if (text.includes("invalid email")) {
    return "Please enter a valid email address."
  }
  if (message) return message
  return "Registration failed. Please try again."
}

export default function RegisterPage() {
  const router = useRouter()
  const toast = useToast()

  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [phone, setPhone] = useState("")
  const [district, setDistrict] = useState("")
  const [accountType, setAccountType] = useState<AccountType>("buyer")
  const [farmName, setFarmName] = useState("")

  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Already signed-in users should never see the registration form:
  // send them straight to their role's dashboard. Wait for the session
  // to finish loading, treat session errors as "logged out" (so the
  // form simply shows), and leave a just-completed sign-up on this
  // page — its own success redirect below handles that case.
  const {
    data: session,
    isPending: isSessionPending,
    error: sessionError,
  } = useSession()
  const sessionUser = session?.user ?? null

  useEffect(() => {
    if (
      isSessionPending ||
      sessionError ||
      !sessionUser ||
      isSubmitting ||
      successMessage
    ) {
      return
    }
    router.replace(getDashboardPath(sessionUser.role))
  }, [
    isSessionPending,
    sessionError,
    sessionUser,
    isSubmitting,
    successMessage,
    router,
  ])

  // Clear a field's error as soon as the user starts fixing it.
  function clearFieldError(field: keyof FormErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  function validateForm(): FormErrors {
    const newErrors: FormErrors = {}

    if (!fullName.trim()) {
      newErrors.fullName = "Please enter your full name."
    }

    if (!email.trim()) {
      newErrors.email = "Please enter your email address."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      newErrors.email =
        "Please enter a valid email address (e.g. name@example.com)."
    }

    if (!password) {
      newErrors.password = "Please create a password."
    } else if (
      password.length < 6 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password)
    ) {
      newErrors.password =
        "Password must be at least 6 characters and include uppercase and lowercase letters."
    }

    if (!phone.trim()) {
      newErrors.phone = "Please enter your phone number."
    }

    if (!district) {
      newErrors.district = "Please select your district."
    }

    if (accountType === "operator" && !farmName.trim()) {
      newErrors.farmName = "Please enter your farm or group name."
    }

    return newErrors
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return // Prevent double submission.

    setFormError("")
    setSuccessMessage("")

    const validationErrors = validateForm()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const { data, error } = await signUpWithEmail({
        name: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        district,
        farmName: accountType === "operator" ? farmName.trim() : undefined,
        // Buyer maps to "user", Operator maps to "operator".
        // (Admin/verification can never be chosen from the frontend.)
        role: accountType === "operator" ? "operator" : "user",
      })

      if (error) {
        const message = getFriendlyErrorMessage(error.message, error.code)
        setFormError(message)
        toast.error(message)
        return
      }

      const successText =
        accountType === "operator"
          ? "Operator account created successfully!"
          : "Account created successfully!"
      setSuccessMessage(successText)
      toast.success(successText)
      // Better Auth signs the new user in automatically on sign-up, so
      // send them straight to their own role's dashboard (same mapping
      // as the login page). The role comes from the backend response;
      // fall back to the account type chosen in the form.
      const newRole = data?.user?.role ?? accountType
      const dashboardPath =
        newRole === "operator" ? "/dashboard/operator" : "/dashboard/user"
      // Brief pause so the success message can be read first.
      window.setTimeout(() => {
        router.replace(dashboardPath)
      }, 1400)
    } catch {
      const message =
        "Could not connect to the server. Please make sure the backend is running and try again."
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const accountTypeOptions = [
    {
      value: "buyer" as AccountType,
      title: "Buyer",
      description: "Pre-order fresh harvests directly from farmers.",
      icon: ShoppingBasket,
    },
    {
      value: "operator" as AccountType,
      title: "Operator",
      description: "Offer harvests from your farm or farmer group.",
      icon: Tractor,
    },
  ]

  // While the session is loading (or the redirect above is happening),
  // show the placeholder instead of flashing the registration form at
  // an already signed-in user.
  if (
    isSessionPending ||
    (sessionUser && !sessionError && !isSubmitting && !successMessage)
  ) {
    return <RegisterFallback />
  }

  return (
    <main className="bg-[#F4F1EA] px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-3xl border border-[#e8e2d8] bg-white shadow-xl shadow-[#25324A]/5 lg:grid-cols-[1fr_1.15fr]">
        {/* Left branding panel (desktop only) */}
        <aside className="hidden flex-col justify-between gap-10 bg-[#25324A] p-10 text-white lg:flex">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-white/10 p-2">
                <Sprout className="text-[#E7A75B]" size={25} />
              </span>
              <span className="text-2xl font-bold">
                Krishi<span className="text-[#E7A75B]">Haat</span>
              </span>
            </div>
            <h2 className="mt-10 text-3xl leading-snug font-bold">
              Fresh harvests, from farmers to your home.
            </h2>
            <p className="mt-4 leading-7 text-gray-300">
              Join KrishiHaat to pre-order seasonal harvests directly from
              verified farmer groups across Bangladesh.
            </p>
          </div>

          <ul className="space-y-4 text-sm text-gray-200">
            {[
              "Pre-order upcoming harvests before they are picked",
              "Buy directly from farmers — no middlemen",
              "Support local farms and farmer groups",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-0.5 rounded-full bg-[#E7A75B]/20 p-1">
                  <Check size={14} className="text-[#E7A75B]" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </aside>

        {/* Registration form */}
        <section className="p-6 sm:p-10">
          <h1 className="text-3xl font-bold text-[#25324A]">
            Create your account
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#6b675c]">
            Register as a buyer to pre-order harvests, or as an operator to
            offer harvests from your farm or group.
          </p>

          {formError && (
            <div
              className="mt-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          {successMessage && (
            <div
              className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
              role="status"
            >
              <CircleCheck size={18} className="mt-0.5 shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            {/* Account type */}
            <fieldset>
              <legend className="text-sm font-semibold text-[#25324A]">
                Account Type <span className="text-[#B65F45]">*</span>
              </legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {accountTypeOptions.map((option) => {
                  const Icon = option.icon
                  const isSelected = accountType === option.value
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        isSelected
                          ? "border-[#25324A] bg-[#F4F1EA] ring-2 ring-[#25324A]/15"
                          : "border-[#d8d2c4] bg-white hover:border-[#25324A]/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="account-type"
                        value={option.value}
                        checked={isSelected}
                        onChange={() => setAccountType(option.value)}
                        className="sr-only"
                      />
                      <span
                        className={`rounded-lg p-2 ${
                          isSelected
                            ? "bg-[#25324A] text-[#E7A75B]"
                            : "bg-[#F4F1EA] text-[#25324A]"
                        }`}
                      >
                        <Icon size={20} />
                      </span>
                      <span>
                        <span className="block font-semibold text-[#25324A]">
                          {option.title}
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-[#6b675c]">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            {/* Full name */}
            <div className="space-y-2">
              <label
                htmlFor="full-name"
                className="text-sm font-semibold text-[#25324A]"
              >
                Full Name <span className="text-[#B65F45]">*</span>
              </label>
              <input
                id="full-name"
                type="text"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value)
                  clearFieldError("fullName")
                }}
                placeholder="e.g. Rahim Uddin"
                autoComplete="name"
                aria-invalid={!!errors.fullName}
                aria-describedby={
                  errors.fullName ? "full-name-error" : undefined
                }
                className={fieldClass(!!errors.fullName)}
              />
              <FieldError id="full-name-error" message={errors.fullName} />
            </div>

            {/* Email + phone */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Email <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    clearFieldError("email")
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={fieldClass(!!errors.email)}
                />
                <FieldError id="email-error" message={errors.email} />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="phone"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Phone Number <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value)
                    clearFieldError("phone")
                  }}
                  placeholder="+880 1XXXXXXXXX"
                  autoComplete="tel"
                  aria-invalid={!!errors.phone}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className={fieldClass(!!errors.phone)}
                />
                <FieldError id="phone-error" message={errors.phone} />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label
                htmlFor="password"
                className="text-sm font-semibold text-[#25324A]"
              >
                Password <span className="text-[#B65F45]">*</span>
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    clearFieldError("password")
                  }}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password ? "password-error" : "password-hint"
                  }
                  className={`${fieldClass(!!errors.password)} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#6b675c] transition hover:text-[#25324A]"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {errors.password ? (
                <FieldError id="password-error" message={errors.password} />
              ) : (
                <p id="password-hint" className="text-sm text-[#6b675c]">
                  At least 6 characters, including uppercase and lowercase
                  letters.
                </p>
              )}
            </div>

            {/* District */}
            <div className="space-y-2">
              <label
                htmlFor="district"
                className="text-sm font-semibold text-[#25324A]"
              >
                District <span className="text-[#B65F45]">*</span>
              </label>
              <div className="relative">
                <select
                  id="district"
                  value={district}
                  onChange={(event) => {
                    setDistrict(event.target.value)
                    clearFieldError("district")
                  }}
                  aria-invalid={!!errors.district}
                  aria-describedby={
                    errors.district ? "district-error" : undefined
                  }
                  className={`${fieldClass(!!errors.district)} appearance-none pr-11 ${
                    district ? "" : "text-[#9a9584]"
                  }`}
                >
                  <option value="" disabled>
                    Select your district
                  </option>
                  {districts.map((districtName) => (
                    <option key={districtName} value={districtName}>
                      {districtName}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={18}
                  className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[#6b675c]"
                />
              </div>
              <FieldError id="district-error" message={errors.district} />
            </div>

            {/* Farm / group name — operators only */}
            {accountType === "operator" && (
              <div className="space-y-2">
                <label
                  htmlFor="farm-name"
                  className="text-sm font-semibold text-[#25324A]"
                >
                  Farm / Group Name <span className="text-[#B65F45]">*</span>
                </label>
                <input
                  id="farm-name"
                  type="text"
                  value={farmName}
                  onChange={(event) => {
                    setFarmName(event.target.value)
                    clearFieldError("farmName")
                  }}
                  placeholder="e.g. Green Valley Farmer Group"
                  aria-invalid={!!errors.farmName}
                  aria-describedby={
                    errors.farmName ? "farm-name-error" : undefined
                  }
                  className={fieldClass(!!errors.farmName)}
                />
                <FieldError id="farm-name-error" message={errors.farmName} />
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting || !!successMessage}
              className="h-12 w-full bg-[#25324A] text-base font-semibold text-white hover:bg-[#B65F45]"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create Account"
              )}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-[#6b675c]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#B65F45] underline-offset-4 hover:underline"
            >
              Login
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}
