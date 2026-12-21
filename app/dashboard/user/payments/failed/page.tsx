"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { CircleCheck, ShoppingBag, Sprout, XCircle } from "lucide-react"

import {
  isRetryEligible,
  OrderSummary,
  PaymentResultCard,
  PaymentResultProblem,
  PaymentResultSkeleton,
  PrimaryLink,
  ResultActions,
  RetryPaymentButton,
  SecondaryLink,
  usePaymentOrder,
} from "@/components/dashboard/PaymentResult"

function FailedContent() {
  const searchParams = useSearchParams()
  const orderId = searchParams.get("orderId")
  const { order, loadState, refetch } = usePaymentOrder(orderId)

  if (loadState === "loading") {
    return <PaymentResultSkeleton />
  }

  if (loadState !== "ready" || !order) {
    return <PaymentResultProblem loadState={loadState} onRetry={refetch} />
  }

  // Truth from the backend, never from the URL: if this order was in
  // fact paid (e.g. a late gateway confirmation), say so honestly
  // instead of claiming failure.
  if (order.paymentStatus === "paid") {
    return (
      <PaymentResultCard
        variant="success"
        icon={CircleCheck}
        title="Payment Already Completed"
        message="Good news — your payment for this order has already been confirmed by the server. You're all set, and no retry is needed."
      >
        <OrderSummary order={order} />
        <ResultActions>
          <PrimaryLink href={`/dashboard/user/orders/${order._id}`}>
            <ShoppingBag size={18} />
            View Order
          </PrimaryLink>
          <SecondaryLink href="/batches">
            <Sprout size={18} />
            Browse Harvests
          </SecondaryLink>
        </ResultActions>
      </PaymentResultCard>
    )
  }

  const showRetry = isRetryEligible(order)

  return (
    <PaymentResultCard
      variant="failed"
      icon={XCircle}
      title="Payment Failed"
      message="Your payment could not be completed, so your pre-order is not confirmed yet. No successful payment is recorded for this attempt. You can retry payment below if your order is still eligible."
    >
      <OrderSummary order={order} />

      <ResultActions>
        <PrimaryLink href={`/dashboard/user/orders/${order._id}`}>
          <ShoppingBag size={18} />
          View Order
        </PrimaryLink>
        {showRetry && <RetryPaymentButton orderId={order._id} />}
        <SecondaryLink href="/batches">
          <Sprout size={18} />
          Browse Harvests
        </SecondaryLink>
      </ResultActions>
    </PaymentResultCard>
  )
}

export default function PaymentFailedPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<PaymentResultSkeleton />}>
        <FailedContent />
      </Suspense>
    </div>
  )
}
