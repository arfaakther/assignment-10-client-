"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  Check,
  CircleCheck,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  Sprout,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  getCurrentUser,
  signInWithEmail,
  signInWithGoogle,
  useSession,
} from "@/lib/auth-client"
import type { UserRole } from "@/lib/auth-client"
import { useToast } from "@/lib/toast"

// Same role -> dashboard mapping used in the Navbar.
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

// Only allow internal paths (starting with "/") as post-login destinations.
// External URLs, protocol-relative URLs ("//evil.com"), backslash tricks,
// and loops back to /login or /register are all rejected (return null,
// meaning "use the role dashboard instead").
function getSafeCallbackURL(rawValue: string | null): string | null {
  if (!rawValue) return null
  try {
    const base = "http://internal.local"
    const parsed = new URL(rawValue, base)
    if (parsed.origin !== base) return null
    if (parsed.pathname === "/login" || parsed.pathname === "/register") {
      return null
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return null
  }
}

// Turn backend errors into friendly messages without exposing internal
// details (e.g. never reveal whether the email exists or the password
// was wrong — both cases get the same message).
function getFriendlyLoginError(message?: string, code?: string): string {
  const text = (message ?? "").toLowerCase()

  if (
    code === "INVALID_EMAIL_OR_PASSWORD" ||
    text.includes("invalid email or password") ||
    text.includes("invalid credentials")
  ) {
    return "Incorrect email or password. Please try again."
  }
  if (code === "EMAIL_NOT_VERIFIED" || text.includes("not verified")) {
    return "Please verify your email before logging in."
  }
  return "Login failed. Please try again later."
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

// The official multi-colour Google "G" mark (Lucide has no brand icons).
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.07.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  )
}

interface FormErrors {
  email?: string
  password?: string
}

function LoginForm() {
  const router = useRouter()
  const toast = useToast()
  const searchParams = useSearchParams()

  // Optional intended destination, e.g. /login?callbackURL=/dashboard/operator
  const safeCallbackURL = getSafeCallbackURL(searchParams.get("callbackURL"))

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  // Better Auth's rememberMe defaults to true; the checkbox reflects that.
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showRegisteredMessage, setShowRegisteredMessage] = useState(
    () => searchParams.get("registered") === "true"
  )
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState("")
  const [infoMessage, setInfoMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  // Disable all auth buttons while any auth request is processing.
  const isBusy = isSubmitting || isGoogleLoading

  // Already signed-in users should never see the login form: send them
  // straight to their role's dashboard (or their safe callbackURL, as
  // after a fresh sign-in). Wait for the session to finish loading and
  // treat session errors as "logged out" so the form simply shows.
  const {
    data: session,
    isPending: isSessionPending,
    error: sessionError,
  } = useSession()
  const sessionUser = session?.user ?? null

  useEffect(() => {
    if (isSessionPending || sessionError || !sessionUser || isBusy) return
    router.replace(safeCallbackURL ?? getDashboardPath(sessionUser.role))
  }, [isSessionPending, sessionError, sessionUser, isBusy, router, safeCallbackURL])

  function clearFieldError(field: keyof FormErrors) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  function validateForm(): FormErrors {
    const newErrors: FormErrors = {}

    if (!email.trim()) {
      newErrors.email = "Please enter your email address."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      newErrors.email =
        "Please enter a valid email address (e.g. name@example.com)."
    }

    if (!password) {
      newErrors.password = "Please enter your password."
    }

    return newErrors
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isBusy) return // Prevent double submission.

    setFormError("")
    setInfoMessage("")

    const validationErrors = validateForm()
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const { data, error } = await signInWithEmail({
        email: email.trim(),
        password,
        rememberMe,
      })

      if (error) {
        const message = getFriendlyLoginError(error.message, error.code)
        setFormError(message)
        toast.error(message)
        return
      }

      // Get the authenticated user to decide where to send them.
      const sessionUser = await getCurrentUser()
      const role = sessionUser?.role ?? data?.user?.role ?? null

      toast.success("Welcome back! You are signed in.")
      // A safe intended destination wins; otherwise go to their dashboard.
      router.replace(safeCallbackURL ?? getDashboardPath(role))
    } catch {
      const message =
        "Could not connect to the server. Please make sure the backend is running and try again."
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    if (isBusy) return
    setFormError("")
    setInfoMessage("")
    setIsGoogleLoading(true)
    try {
      // Pass an absolute frontend URL as the post-OAuth destination.
      // The backend redirects here after Google sign-in; because auth
      // runs same-origin through the Next.js /api/auth proxy, the
      // session and OAuth-state cookies are first-party and survive.
      // Note: the role is unknown before OAuth, so after Google sign-in
      // users land on the callback path (home by default) logged in —
      // their role dashboard is then one click away in the Navbar.
      const callbackTarget = safeCallbackURL ?? "/"
      const { error } = await signInWithGoogle(
        `${window.location.origin}${callbackTarget}`
      )
      if (error) {
        const message =
          "Google sign-in is not available right now. Please log in with your email instead."
        setFormError(message)
        toast.error(message)
      }
      // On success the Better Auth client redirects the browser to Google.
    } catch {
      const message =
        "Google sign-in is not available right now. Please log in with your email instead."
      setFormError(message)
      toast.error(message)
    } finally {
      setIsGoogleLoading(false)
    }
  }

  function handleForgotPassword() {
    // Password recovery is not configured yet — be honest about it
    // instead of linking to a page that does not exist.
    setFormError("")
    const message =
      "Password recovery is not available yet. Please contact support@krishihaat.com for help resetting your password."
    setInfoMessage(message)
    toast.info(message)
  }

  // While the session is loading (or the redirect above is happening),
  // show the same skeleton as the Suspense fallback instead of flashing
  // the login form at an already signed-in user.
  if (isSessionPending || (sessionUser && !sessionError && !isBusy)) {
    return <LoginFallback />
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
              Welcome back to KrishiHaat.
            </h2>
            <p className="mt-4 leading-7 text-gray-300">
              Log in to pre-order fresh harvests directly from verified farmer
              groups across Bangladesh.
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

        {/* Login form */}
        <section className="p-6 sm:p-10">
          <h1 className="text-3xl font-bold text-[#25324A]">Welcome back</h1>
          <p className="mt-2 text-sm leading-6 text-[#6b675c]">
            Log in to your KrishiHaat account to continue.
          </p>

          {showRegisteredMessage && (
            <div
              className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
              role="status"
            >
              <CircleCheck size={18} className="mt-0.5 shrink-0" />
              <p className="flex-1">
                Account created successfully! Please log in with your new
                account.
              </p>
              <button
                type="button"
                onClick={() => setShowRegisteredMessage(false)}
                aria-label="Dismiss message"
                className="shrink-0 transition hover:text-emerald-900"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {formError && (
            <div
              className="mt-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          {infoMessage && (
            <div
              className="mt-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              role="status"
            >
              <Info size={18} className="mt-0.5 shrink-0" />
              <p className="flex-1">{infoMessage}</p>
              <button
                type="button"
                onClick={() => setInfoMessage("")}
                aria-label="Dismiss message"
                className="shrink-0 transition hover:text-amber-900"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            {/* Email */}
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
                disabled={isBusy}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
                className={fieldClass(!!errors.email)}
              />
              <FieldError id="email-error" message={errors.email} />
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
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={isBusy}
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password ? "password-error" : undefined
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
              <FieldError id="password-error" message={errors.password} />
            </div>

            {/* Remember me + Forgot password */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#25324A]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  disabled={isBusy}
                  className="h-4 w-4 rounded border-[#d8d2c4] accent-[#25324A]"
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isBusy}
                className="text-sm font-semibold text-[#B65F45] underline-offset-4 transition hover:underline disabled:opacity-60"
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isBusy}
              className="h-12 w-full bg-[#25324A] text-base font-semibold text-white hover:bg-[#B65F45]"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Logging in...
                </>
              ) : (
                "Login"
              )}
            </Button>
          </form>

          {/* Divider */}
          <div className="mt-8 flex items-center gap-4" aria-hidden="true">
            <span className="h-px flex-1 bg-[#e8e2d8]" />
            <span className="text-sm text-[#6b675c]">or continue with</span>
            <span className="h-px flex-1 bg-[#e8e2d8]" />
          </div>

          {/* Google sign-in */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isBusy}
            className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#d8d2c4] bg-white text-base font-semibold text-[#25324A] transition hover:bg-[#F4F1EA] disabled:opacity-60"
          >
            {isGoogleLoading ? (
              <>
                <LoaderCircle className="animate-spin" />
                Redirecting to Google...
              </>
            ) : (
              <>
                <GoogleIcon />
                Continue with Google
              </>
            )}
          </button>

          <p className="mt-8 text-center text-sm text-[#6b675c]">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#B65F45] underline-offset-4 hover:underline"
            >
              Register
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}

// Placeholder shown while the search params are read on the client
// (useSearchParams needs a Suspense boundary during prerendering).
function LoginFallback() {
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

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  )
}
