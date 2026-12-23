import { getAuthToken } from "./auth-client"

// Shared helpers for the Operator Sales & Earnings pages.
// Sales endpoints require a Better Auth JWT (Bearer token) from a
// VERIFIED operator — minted from the session cookie by the existing
// getAuthToken() helper. The backend independently verifies the
// token, the operator role + verified flag in MongoDB, and scopes
// every result to the token's operator on every request.

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

export class OperatorSalesApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "OperatorSalesApiError"
    this.status = status
  }
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// GET /api/operator/sales/overview — revenue is GROSS paid sales
// (stored order totals incl. delivery charges), never profit.
export interface SalesOverview {
  totalRevenue: number
  totalQuantitySold: number
  totalPaidOrders: number
  totalBatches: number
  totalActiveBatches: number
}

// One row of GET /api/operator/sales/batches (zeros when no sales yet).
export interface BatchSales {
  _id: string
  batchId: string
  title?: string
  cropName?: string
  district?: string
  pricePerKg?: number
  totalKg?: number
  availableKg?: number
  harvestDate?: string
  status?: string
  createdAt?: string
  quantitySold: number
  totalRevenue: number
  paidOrdersCount: number
}

// One paid order row of the batch sales detail. The backend fields
// here are already privacy-scoped (no email/phone/address/tranId).
export interface BatchPaidOrder {
  orderId: string
  buyerName?: string
  quantityKg?: number
  amountPaid?: number
  paymentStatus?: string
  orderStatus?: string
  orderDate?: string
  paymentDate?: string | null
}

// One order row from GET /api/orders/operator/mine. The backend scopes
// results to the authenticated operator and withholds buyerEmail/tranId;
// buyer name/phone/address/district are included for fulfilment.
export interface OperatorOrder {
  _id: string
  batchId?: string
  batchTitle?: string
  cropName?: string
  batchImage?: string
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
  createdAt?: string
}

// GET /api/operator/sales/batches/:batchId response data.
export interface BatchSalesDetail {
  batch: {
    _id?: string
    title?: string
    cropName?: string
    category?: string
    district?: string
    image?: string
    description?: string
    harvestDate?: string
    totalKg?: number
    availableKg?: number
    pricePerKg?: number
    minOrderKg?: number
    deliveryCharge?: number
    status?: string
    operatorName?: string
    farmName?: string
    createdAt?: string
  }
  totalQuantitySold: number
  totalRevenue: number
  totalPaidOrders: number
  orders: BatchPaidOrder[]
  pagination: Pagination
}

interface SalesEnvelope<T> {
  success?: boolean
  message?: string
  data?: T
  pagination?: Pagination
}

// Authenticated operator API call (sales reads, operator orders and
// batch mutations). Throws OperatorSalesApiError with the HTTP status
// so pages can distinguish 401 (session expired), 403 (not a verified
// operator), 404 (batch not found/not owned) and 409 (backend business
// rule, e.g. batch has orders / paid orders). Pass method + body for
// PATCH/DELETE batch actions; ownership is always enforced server-side.
export async function operatorSalesFetch<T>(
  path: string,
  init?: { method?: string; body?: unknown }
): Promise<{ data: T; pagination?: Pagination }> {
  const { data: tokenData, error: tokenError } = await getAuthToken()
  if (tokenError || !tokenData?.token) {
    throw new OperatorSalesApiError(
      401,
      "Your session has expired. Please log in again."
    )
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        Authorization: `Bearer ${tokenData.token}`,
        ...(init?.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(init?.body !== undefined
        ? { body: JSON.stringify(init.body) }
        : {}),
    })
  } catch {
    throw new OperatorSalesApiError(
      0,
      "We couldn't connect to the server. Please check your connection and try again."
    )
  }

  const json = (await response
    .json()
    .catch(() => null)) as SalesEnvelope<T> | null
  if (
    !response.ok ||
    !json ||
    json.success !== true ||
    json.data === undefined
  ) {
    throw new OperatorSalesApiError(
      response.status,
      typeof json?.message === "string" && json.message.trim()
        ? json.message
        : "Request failed. Please try again."
    )
  }

  return { data: json.data, pagination: json.pagination }
}
