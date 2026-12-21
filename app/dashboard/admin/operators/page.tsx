"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  Eye,
  MapPin,
  RotateCcw,
  Tractor,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminUserAvatar } from "@/components/dashboard/AdminUserAvatar"
import { OperatorVerificationActions } from "@/components/dashboard/OperatorVerificationActions"
import {
  AdminApiError,
  adminFetch,
  type AdminUser,
  type Pagination,
} from "@/lib/admin-api"

type VerificationFilter = "all" | "pending" | "verified" | "rejected"

const filterTabs: { value: VerificationFilter; label: string }[] = [
  { value: "all", label: "All Operators" },
  { value: "pending", label: "Pending Verification" },
  { value: "verified", label: "Verified Operators" },
  { value: "rejected", label: "Rejected Operators" },
]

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

function StatusBadge({ user }: { user: AdminUser }) {
  if (user.verificationStatus === "verified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        <BadgeCheck size={13} />
        Verified
      </span>
    )
  }
  if (user.verificationStatus === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        <XCircle size={13} />
        Rejected
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
      <Clock size={13} />
      Pending
    </span>
  )
}

export default function AdminOperatorsPage() {
  const router = useRouter()
  const [operators, setOperators] = useState<AdminUser[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [filter, setFilter] = useState<VerificationFilter>("all")
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadOperators() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          verification: filter,
          page: String(page),
          limit: "20",
        })
        const { data, pagination: pageInfo } = await adminFetch<AdminUser[]>(
          `/api/admin/operators?${params.toString()}`
        )
        if (cancelled) return
        setOperators(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/operators")
          return
        }
        setOperators([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load operators. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadOperators()
    return () => {
      cancelled = true
    }
  }, [filter, page, reloadKey, router])

  function handleVerified(message: string) {
    setSuccessMessage(message)
    setReloadKey((key) => key + 1)
  }

  const totalPages = pagination.totalPages

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <Tractor size={28} className="text-[#B65F45]" />
          Operator Management
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          Review farmer-group operator applications. Only verified operators can
          publish harvest batches.
        </p>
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

      {/* Verification tabs */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filter operators by verification status"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFilter(tab.value)
                setPage(1)
                setSuccessMessage("")
              }}
              className={`h-10 rounded-lg px-4 text-sm font-semibold transition ${
                active
                  ? "bg-[#25324A] text-white"
                  : "border border-[#d8d2c4] bg-white text-[#25324A] hover:bg-[#F4F1EA]"
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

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
              <div className="h-11 w-11 rounded-full bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-9 w-36 rounded-lg bg-[#25324A]/10" />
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
            Couldn&apos;t load operators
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
      ) : operators.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Tractor size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No operators here
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {filter === "pending"
              ? "There are no operators waiting for verification right now."
              : filter === "verified"
                ? "No operators have been verified yet."
                : filter === "rejected"
                  ? "No operators have been rejected."
                  : "No operators have registered yet."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total}{" "}
            {pagination.total === 1 ? "operator" : "operators"} found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {operators.map((operator) => (
              <div
                key={operator._id}
                className="p-5 transition hover:bg-[#F4F1EA]/60"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <AdminUserAvatar
                      user={operator}
                      className="h-11 w-11 shrink-0 text-sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-[#25324A]">
                          {operator.name?.trim() || "Unnamed operator"}
                        </p>
                        <StatusBadge user={operator} />
                      </div>
                      <p className="truncate text-sm text-[#6b675c]">
                        {operator.email}
                      </p>
                      <p className="mt-1 text-sm text-[#6b675c]">
                        {operator.farmName?.trim()
                          ? `${operator.farmName} · `
                          : ""}
                        {operator.phone?.trim() || "No phone provided"}
                        {operator.district?.trim() && (
                          <span className="inline-flex items-center gap-1">
                            {" · "}
                            <MapPin size={13} />
                            {operator.district}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-sm text-[#6b675c]">
                        Registered {formatDate(operator.createdAt)}
                        {operator.verificationStatus === "rejected" &&
                          operator.reviewReason?.trim() && (
                            <span className="block text-red-600 sm:inline">
                              {" "}
                              Reason: {operator.reviewReason}
                            </span>
                          )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <OperatorVerificationActions
                      key={`${operator._id}-${operator.verificationStatus ?? "pending"}`}
                      operator={operator}
                      onDone={handleVerified}
                    />
                    <Link
                      href={`/dashboard/admin/operators/${operator._id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
                    >
                      <Eye size={15} />
                      View Details
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Operator pages"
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
    </div>
  )
}
