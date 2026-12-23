import PaymentFailedPage from "@/app/dashboard/user/payments/failed/page"

// Public payment result route (/payment/fail?orderId=…). Renders the
// exact same result component as the dashboard payments flow — the page
// decides everything from the backend order/payment status, never from
// the URL, so both entry points always agree.
export default function PaymentFailRoute() {
  return (
    <main className="bg-[#F4F1EA] px-4 py-10 sm:px-6 lg:py-14">
      <PaymentFailedPage />
    </main>
  )
}
