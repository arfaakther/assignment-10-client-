import PaymentSuccessPage from "@/app/dashboard/user/payments/success/page"

// Public payment result route (/payment/success?orderId=…). Renders the
// exact same result component as the dashboard payments flow — the page
// decides everything from the backend order/payment status, never from
// the URL, so both entry points always agree.
export default function PaymentSuccessRoute() {
  return (
    <main className="bg-[#F4F1EA] px-4 py-10 sm:px-6 lg:py-14">
      <PaymentSuccessPage />
    </main>
  )
}
