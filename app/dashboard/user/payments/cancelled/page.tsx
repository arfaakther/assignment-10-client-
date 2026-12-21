"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Ban, CircleCheck, ShoppingBag, Sprout } from "lucide-react"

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

function CancelledContent() {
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
  // instead of implying a cancellation.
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
  const isRefundPending = order.paymentStatus === "refund_pending"

  return (
    <PaymentResultCard
      variant="cancelled"
      icon={Ban}
      title="Payment Cancelled"
      message={
        isRefundPending
          ? "This payment attempt was cancelled, but a refund is already pending for a previously successful payment on this order. Please check your order for details."
          : "You cancelled the payment, so no successful payment was recorded for this attempt. Your order is still unpaid — you can retry payment whenever you're ready, if it is still eligible."
      }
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

export default function PaymentCancelledPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<PaymentResultSkeleton />}>
        <CancelledContent />
      </Suspense>
    </div>
  )
}
