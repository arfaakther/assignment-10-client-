import { getAuthToken } from "./auth-client"

// Shared helpers for the Admin Dashboard pages.
// Every admin endpoint requires a Better Auth JWT (Bearer token) —
// minted from the session cookie by the existing getAuthToken() helper.
// The backend independently verifies the token AND the admin role in
// MongoDB on every request; these helpers only transport the token.

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

export class AdminApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "AdminApiError"
    this.status = status
  }
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface AdminUser {
  _id: string
  name?: string
  email?: string
  image?: string | null
  emailVerified?: boolean
  role?: string
  phone?: string | null
  district?: string | null
  address?: string | null
  farmName?: string | null
  isVerified?: boolean
  // Derived by the backend for operators: verified | pending | rejected
  verificationStatus?: "verified" | "pending" | "rejected" | null
  reviewReason?: string | null
  reviewedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface AdminStats {
  totalUsers: number
  totalBuyers: number
  totalOperators: number
  verifiedOperators: number
  pendingOperators: number
  rejectedOperators: number
  totalBatches: number
  openBatches: number
  totalOrders: number
  pendingPayments: number
  completedOrders: number
  recentUsers: AdminUser[]
}

export interface AdminBatch {
  _id: string
  title?: string
  cropName?: string
  category?: string
  image?: string
  district?: string
  harvestDate?: string
  totalKg?: number
  availableKg?: number
  pricePerKg?: number
  minOrderKg?: number
  status?: string
  operatorName?: string
  farmName?: string
  createdAt?: string
}

export interface AdminOrder {
  _id: string
  buyerName?: string
  batchTitle?: string
  cropName?: string
  quantityKg?: number
  totalAmount?: number
  status?: string
  paymentStatus?: string
  district?: string
  createdAt?: string
}

interface AdminEnvelope<T> {
  success?: boolean
  message?: string
  data?: T
  pagination?: Pagination
}

// Authenticated admin API call. Throws AdminApiError with the HTTP
// status so pages can react differently to 401 (session expired)
// versus other errors. Network failures throw a status-0 error.
export async function adminFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<{ data: T; pagination?: Pagination }> {
  const { data: tokenData, error: tokenError } = await getAuthToken()
  if (tokenError || !tokenData?.token) {
    throw new AdminApiError(
      401,
      "Your session has expired. Please log in again."
    )
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${tokenData.token}`,
        ...(init.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new AdminApiError(
      0,
      "We couldn't connect to the server. Please check your connection and try again."
    )
  }

  const json = (await response
    .json()
    .catch(() => null)) as AdminEnvelope<T> | null
  if (
    !response.ok ||
    !json ||
    json.success !== true ||
    json.data === undefined
  ) {
    throw new AdminApiError(
      response.status,
      typeof json?.message === "string" && json.message.trim()
        ? json.message
        : "Request failed. Please try again."
    )
  }

  return { data: json.data, pagination: json.pagination }
}
