"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CircleCheck,
  Clock,
  RotateCcw,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminUserAvatar } from "@/components/dashboard/AdminUserAvatar"
import { OperatorVerificationActions } from "@/components/dashboard/OperatorVerificationActions"
import { AdminApiError, adminFetch, type AdminUser } from "@/lib/admin-api"

function formatDate(value: string | undefined | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#F4F1EA] p-4">
      <p className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
        {label}
      </p>
      <p className="mt-1 font-semibold break-words text-[#25324A]">{value}</p>
    </div>
  )
}

export default function AdminOperatorDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()

  const [operator, setOperator] = useState<AdminUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadOperator() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const { data } = await adminFetch<AdminUser>(
          `/api/admin/operators/${encodeURIComponent(id)}`
        )
        if (!cancelled) setOperator(data)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace(
            `/login?callbackURL=${encodeURIComponent(`/dashboard/admin/operators/${id}`)}`
          )
          return
        }
        setOperator(null)
        setErrorMessage(
          error instanceof AdminApiError && error.status === 404
            ? "This operator could not be found. They may have been removed."
            : error instanceof AdminApiError
              ? error.message
              : "We couldn't load this operator. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadOperator()
    return () => {
      cancelled = true
    }
  }, [id, reloadKey, router])

  function handleVerified(message: string) {
    setSuccessMessage(message)
    setReloadKey((key) => key + 1)
  }

  const verificationStatus =
    operator?.verificationStatus ??
    (operator?.isVerified ? "verified" : "pending")

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Back link */}
      <Link
        href="/dashboard/admin/operators"
        className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
      >
        <ArrowLeft size={16} />
        Back to Operators
      </Link>

      {isLoading ? (
        <div className="animate-pulse space-y-6" aria-hidden="true">
          <div className="h-36 rounded-2xl bg-[#25324A]/10" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-16 rounded-xl bg-[#25324A]/10" />
            ))}
          </div>
          <div className="h-32 rounded-2xl bg-[#25324A]/10" />
        </div>
      ) : errorMessage || !operator ? (
        <div
          className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-14 text-center shadow-sm"
          role="alert"
        >
          <span className="rounded-full bg-red-50 p-4 text-red-600">
            <AlertCircle size={32} />
          </span>
          <h1 className="mt-5 text-xl font-bold text-[#25324A]">
            Operator not available
          </h1>
          <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
            {errorMessage || "This operator could not be found."}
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
      ) : (
        <>
          {successMessage && (
            <div
              className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
              role="status"
            >
              <CircleCheck size={18} className="mt-0.5 shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          {/* Profile header */}
          <section className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-4">
              <AdminUserAvatar user={operator} className="h-16 w-16 text-xl" />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold break-words text-[#25324A]">
                  {operator.name?.trim() || "Unnamed operator"}
                </h1>
                <p className="mt-1 break-all text-[#6b675c]">
                  {operator.email}
                </p>
                {operator.farmName?.trim() && (
                  <p className="mt-1 font-medium text-[#25324A]">
                    {operator.farmName}
                  </p>
                )}
              </div>
              {verificationStatus === "verified" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                  <BadgeCheck size={16} />
                  Verified
                </span>
              ) : verificationStatus === "rejected" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-red-700">
                  <XCircle size={16} />
                  Rejected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
                  <Clock size={16} />
                  Pending verification
                </span>
              )}
            </div>
          </section>

          {/* Profile details */}
          <section
            aria-label="Operator profile details"
            className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8"
          >
            <h2 className="font-bold text-[#25324A]">Profile Details</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <DetailRow
                label="Full name"
                value={operator.name?.trim() || "Not provided"}
              />
              <DetailRow label="Email" value={operator.email || "—"} />
              <DetailRow
                label="Phone"
                value={operator.phone?.trim() || "Not provided"}
              />
              <DetailRow
                label="District"
                value={operator.district?.trim() || "Not provided"}
              />
              <DetailRow
                label="Address"
                value={operator.address?.trim() || "Not provided"}
              />
              <DetailRow
                label="Farm / Group name"
                value={operator.farmName?.trim() || "Not provided"}
              />
              <DetailRow
                label="Email verified"
                value={operator.emailVerified ? "Yes" : "No"}
              />
              <DetailRow
                label="Registered"
                value={formatDate(operator.createdAt)}
              />
              <DetailRow
                label="Last updated"
                value={formatDate(operator.updatedAt)}
              />
              <DetailRow
                label="Reviewed at"
                value={
                  operator.reviewedAt
                    ? formatDate(operator.reviewedAt)
                    : "Not reviewed yet"
                }
              />
            </div>

            {verificationStatus === "rejected" && (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <span className="font-semibold">Rejection reason:</span>{" "}
                {operator.reviewReason?.trim() || "Not recorded"}
              </p>
            )}
          </section>

          {/* Verification actions */}
          <section
            aria-label="Verification actions"
            className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm sm:p-8"
          >
            <h2 className="font-bold text-[#25324A]">Verification</h2>
            <p className="mt-2 leading-6 text-[#6b675c]">
              Approving marks this operator as verified — they can immediately
              publish harvest batches. Rejecting keeps them blocked and saves
              your reason for the audit trail. Unverifying a verified
              operator returns them to the pending pool without changing
              their role, batches, or orders.
            </p>
            <div className="mt-4">
              <OperatorVerificationActions
                key={`${operator._id}-${verificationStatus}`}
                operator={operator}
                onDone={handleVerified}
              />
            </div>
          </section>
        </>
      )}
    </div>
  )
}
