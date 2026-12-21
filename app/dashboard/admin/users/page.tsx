"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminUserAvatar } from "@/components/dashboard/AdminUserAvatar"
import {
  AdminApiError,
  adminFetch,
  type AdminUser,
  type Pagination,
} from "@/lib/admin-api"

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

function roleBadgeClass(role: string | undefined): string {
  switch (role) {
    case "admin":
      return "bg-red-50 text-red-700"
    case "operator":
      return "bg-amber-50 text-amber-700"
    default:
      return "bg-emerald-50 text-emerald-700"
  }
}

function roleLabel(role: string | undefined): string {
  switch (role) {
    case "admin":
      return "Admin"
    case "operator":
      return "Operator"
    default:
      return "Buyer"
  }
}

function verificationLabel(user: AdminUser): string | null {
  if (user.role !== "operator") return null
  switch (user.verificationStatus) {
    case "verified":
      return "Verified"
    case "rejected":
      return "Rejected"
    default:
      return "Pending"
  }
}

function verificationBadgeClass(user: AdminUser): string {
  switch (user.verificationStatus) {
    case "verified":
      return "bg-emerald-50 text-emerald-700"
    case "rejected":
      return "bg-red-50 text-red-700"
    default:
      return "bg-amber-50 text-amber-700"
  }
}

const inputClass =
  "w-full rounded-lg border border-[#d8d2c4] bg-white px-4 py-3 text-sm text-[#25324A] outline-none transition placeholder:text-[#9a9584] focus:border-[#B65F45] focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"

// Detail row inside the user-details modal.
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#F4F1EA] p-3">
      <p className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
        {label}
      </p>
      <p className="mt-1 font-semibold break-words text-[#25324A]">{value}</p>
    </div>
  )
}

export default function AdminUsersPage() {
  const router = useRouter()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [page, setPage] = useState(1)

  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)

  // Debounce the search box (500 ms), resetting to page 1.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let cancelled = false

    async function loadUsers() {
      setIsLoading(true)
      setErrorMessage("")
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        })
        if (debouncedSearch) params.set("search", debouncedSearch)
        if (roleFilter) params.set("role", roleFilter)

        const { data, pagination: pageInfo } = await adminFetch<AdminUser[]>(
          `/api/admin/users?${params.toString()}`
        )
        if (cancelled) return
        setUsers(Array.isArray(data) ? data : [])
        if (pageInfo) setPagination(pageInfo)
      } catch (error) {
        if (cancelled) return
        if (error instanceof AdminApiError && error.status === 401) {
          router.replace("/login?callbackURL=/dashboard/admin/users")
          return
        }
        setUsers([])
        setErrorMessage(
          error instanceof AdminApiError
            ? error.message
            : "We couldn't load users. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadUsers()
    return () => {
      cancelled = true
    }
  }, [page, debouncedSearch, roleFilter, reloadKey, router])

  const totalPages = pagination.totalPages

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <Users size={28} className="text-[#B65F45]" />
          User Management
        </h1>
        <p className="mt-2 leading-6 text-[#6b675c]">
          All registered KrishiHaat accounts. Roles can only be set at
          registration or by a server admin in the database — they cannot be
          changed from this page.
        </p>
      </div>

      {/* Search + role filter */}
      <section
        aria-label="Search and filter users"
        className="rounded-2xl border border-[#e8e2d8] bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#9a9584]"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users by name or email"
              className={`${inputClass} pl-11`}
            />
          </div>
          <div className="relative">
            <select
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by role"
              className={`${inputClass} appearance-none pr-11`}
            >
              <option value="">All roles</option>
              <option value="user">Buyers</option>
              <option value="operator">Operators</option>
              <option value="admin">Admins</option>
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
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-4 border-b border-[#e8e2d8] p-5 last:border-b-0"
            >
              <div className="h-11 w-11 rounded-full bg-[#25324A]/10" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 rounded bg-[#25324A]/10" />
                <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
              </div>
              <div className="h-6 w-20 rounded-full bg-[#25324A]/10" />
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
            Couldn&apos;t load users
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
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto inline-flex rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
            <Users size={32} />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#25324A]">
            No users found
          </h2>
          <p className="mx-auto mt-2 max-w-md leading-6 text-[#6b675c]">
            {debouncedSearch || roleFilter
              ? "No registered users match your search and filters. Try different keywords or roles."
              : "No users have registered on KrishiHaat yet."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[#6b675c]" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "user" : "users"} found
          </p>
          <div className="divide-y divide-[#e8e2d8] overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm">
            {users.map((user) => {
              const verification = verificationLabel(user)
              return (
                <div
                  key={user._id}
                  className="flex flex-col gap-3 p-5 transition hover:bg-[#F4F1EA]/60 sm:flex-row sm:items-center"
                >
                  <AdminUserAvatar
                    user={user}
                    className="h-11 w-11 shrink-0 text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[#25324A]">
                      {user.name?.trim() || "Unnamed user"}
                    </p>
                    <p className="truncate text-sm text-[#6b675c]">
                      {user.email}
                    </p>
                    <p className="mt-0.5 text-sm text-[#6b675c]">
                      {user.district?.trim() ? `${user.district} · ` : ""}
                      Joined {formatDate(user.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClass(user.role)}`}
                    >
                      {roleLabel(user.role)}
                    </span>
                    {verification && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${verificationBadgeClass(user)}`}
                      >
                        {verification}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
                    >
                      <Eye size={15} />
                      Details
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="User pages"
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

      {/* User details modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#25324A]/60 p-4"
          onClick={() => setSelectedUser(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-details-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <AdminUserAvatar
                  user={selectedUser}
                  className="h-12 w-12 shrink-0 text-base"
                />
                <div className="min-w-0">
                  <h2
                    id="user-details-title"
                    className="truncate text-lg font-bold text-[#25324A]"
                  >
                    {selectedUser.name?.trim() || "Unnamed user"}
                  </h2>
                  <p className="truncate text-sm text-[#6b675c]">
                    {selectedUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close user details"
                className="rounded-lg p-1.5 text-[#6b675c] transition hover:bg-[#F4F1EA] hover:text-[#25324A]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClass(selectedUser.role)}`}
              >
                {roleLabel(selectedUser.role)}
              </span>
              {verificationLabel(selectedUser) && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${verificationBadgeClass(selectedUser)}`}
                >
                  Verification: {verificationLabel(selectedUser)}
                </span>
              )}
              {selectedUser.emailVerified && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Email verified
                </span>
              )}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <DetailRow
                label="Phone"
                value={selectedUser.phone?.trim() || "Not provided"}
              />
              <DetailRow
                label="District"
                value={selectedUser.district?.trim() || "Not provided"}
              />
              <DetailRow
                label="Address"
                value={selectedUser.address?.trim() || "Not provided"}
              />
              <DetailRow
                label="Farm / Group"
                value={selectedUser.farmName?.trim() || "Not provided"}
              />
              <DetailRow
                label="Registered"
                value={formatDate(selectedUser.createdAt)}
              />
              <DetailRow
                label="Last updated"
                value={formatDate(selectedUser.updatedAt)}
              />
            </div>

            {selectedUser.verificationStatus === "rejected" && (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                <span className="font-semibold">Rejection reason:</span>{" "}
                {selectedUser.reviewReason?.trim() || "Not recorded"}
              </p>
            )}

            <p className="mt-5 text-xs leading-5 text-[#6b675c]">
              Account roles and verification are managed securely on the server.
              This page is read-only.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
