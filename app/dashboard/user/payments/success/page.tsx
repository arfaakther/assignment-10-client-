"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  CircleCheck,
  Clock,
  RotateCcw,
  ShoppingBag,
  Sprout,
  Wallet,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  OrderSummary,
  PaymentResultCard,
  PaymentResultProblem,
  PaymentResultSkeleton,
  PrimaryLink,
  ResultActions,
  SecondaryLink,
  usePaymentOrder,
} from "@/components/dashboard/PaymentResult"

function SuccessContent() {
  const searchParams = useSearchParams()
  const orderId = searchParams.get("orderId")
  const { order, loadState, refetch } = usePaymentOrder(orderId)

  if (loadState === "loading") {
    return <PaymentResultSkeleton />
  }

  if (loadState !== "ready" || !order) {
    return <PaymentResultProblem loadState={loadState} onRetry={refetch} />
  }

  // The page URL proves nothing — every headline below is decided by
  // the payment/order status the backend returns for this order.
  const isPaid = order.paymentStatus === "paid"
  const isRefundPending = order.paymentStatus === "refund_pending"
  const isRefunded = order.paymentStatus === "refunded"

  return (
    <PaymentResultCard
      variant={isPaid ? "success" : "processing"}
      icon={
        isPaid ? CircleCheck : isRefundPending || isRefunded ? XCircle : Clock
      }
      title={
        isPaid
          ? "Payment Successful"
          : isRefundPending
            ? "Payment Received — Refund Pending"
            : isRefunded
              ? "Payment Refunded"
              : "Payment Processing"
      }
      message={
        isPaid
          ? "Thank you! Your payment has been confirmed and your harvest pre-order is secured. You can track it from My Orders."
          : isRefundPending
            ? "Your payment succeeded, but this harvest could not be fulfilled, so the order was cancelled and a refund is pending. The amount will be returned through your original payment method."
            : isRefunded
              ? "This payment was refunded. If you have questions about the refund timing, please contact KrishiHaat support."
              : "We haven't received payment confirmation from the gateway yet, so we can't mark this order as paid. Please check again in a moment — this page will update once the server confirms your payment."
      }
    >
      <OrderSummary order={order} />

      <ResultActions>
        <PrimaryLink href={`/dashboard/user/orders/${order._id}`}>
          <ShoppingBag size={18} />
          View Order
        </PrimaryLink>
        <SecondaryLink href="/batches">
          <Sprout size={18} />
          Browse More Harvests
        </SecondaryLink>
        {!isPaid && !isRefunded && (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={refetch}
            className="h-11 px-5 font-semibold text-[#25324A]"
          >
            <RotateCcw size={17} />
            Check again
          </Button>
        )}
      </ResultActions>

      <p className="flex items-center justify-center gap-1.5 px-6 pb-8 text-center text-xs text-[#6b675c]">
        <Wallet size={14} />
        Paid securely via SSLCommerz · Status verified by the server
      </p>
    </PaymentResultCard>
  )
}

export default function PaymentSuccessPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<PaymentResultSkeleton />}>
        <SuccessContent />
      </Suspense>
    </div>
  )
}
