import { getAuthToken } from "./auth-client"

// Shared helpers for the Buyer Dashboard order/payment pages.
// Buyer API routes require a Better Auth JWT (Bearer token) — minted
// from the session cookie by the existing getAuthToken() helper.
// The backend independently verifies the token and the buyer role
// in MongoDB on every request, and scopes data to the token's user.

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

export class BuyerApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "BuyerApiError"
    this.status = status
  }
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// Live batch snapshot included by GET /api/orders/:id (batchInfo).
export interface OrderBatchInfo {
  id?: string
  title?: string
  cropName?: string
  category?: string
  image?: string
  district?: string
  harvestDate?: string
  status?: string
  availableKg?: number
  totalKg?: number
  pricePerKg?: number
}

export interface BuyerOrder {
  _id: string
  batchId?: string
  cropName?: string
  batchTitle?: string
  batchImage?: string
  operatorName?: string
  buyerName?: string
  buyerPhone?: string
  deliveryAddress?: string
  district?: string
  quantityKg?: number
  pricePerKg?: number
  deliveryCharge?: number
  totalAmount?: number
  status?: string
  paymentStatus?: string
  tranId?: string
  createdAt?: string
  updatedAt?: string
  batchInfo?: OrderBatchInfo | null
}

export interface BuyerPayment {
  _id: string
  orderId?: string
  batchId?: string
  tranId?: string
  amount?: number
  currency?: string
  status?: string
  cardType?: string
  cropName?: string
  createdAt?: string
}

interface BuyerEnvelope<T> {
  success?: boolean
  message?: string
  data?: T
  pagination?: Pagination
}

// Authenticated buyer API call. Throws BuyerApiError with the HTTP
// status so pages can react differently to 401 (session expired)
// versus other errors. Network failures throw a status-0 error.
export async function buyerFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<{ data: T; pagination?: Pagination }> {
  const { data: tokenData, error: tokenError } = await getAuthToken()
  if (tokenError || !tokenData?.token) {
    throw new BuyerApiError(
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
    throw new BuyerApiError(
      0,
      "We couldn't connect to the server. Please check your connection and try again."
    )
  }

  const json = (await response
    .json()
    .catch(() => null)) as BuyerEnvelope<T> | null
  if (
    !response.ok ||
    !json ||
    json.success !== true ||
    json.data === undefined
  ) {
    throw new BuyerApiError(
      response.status,
      typeof json?.message === "string" && json.message.trim()
        ? json.message
        : "Request failed. Please try again."
    )
  }

  return { data: json.data, pagination: json.pagination }
}

// Only ever redirect to the real SSLCommerz hosts, over HTTPS.
export function isValidGatewayUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === "https:" &&
      (url.hostname === "sandbox.sslcommerz.com" ||
        url.hostname === "securepay.sslcommerz.com")
    )
  } catch {
    return false
  }
}
