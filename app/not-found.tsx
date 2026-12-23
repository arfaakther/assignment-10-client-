import Link from "next/link"
import { ArrowRight, Home, Sprout } from "lucide-react"

// Custom 404 page — same palette and components as the rest of the
// public site, rendered inside the root layout (Navbar/Footer show
// for public paths via PublicChrome).
export default function NotFound() {
  return (
    <main className="bg-[#F4F1EA]">
      <section className="mx-auto flex max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-28">
        <span className="inline-flex rounded-2xl bg-[#25324A] p-4 text-[#E7A75B]">
          <Sprout size={40} />
        </span>
        <p className="mt-8 text-6xl font-bold text-[#25324A] sm:text-7xl">
          404
        </p>
        <h1 className="mt-4 text-3xl font-bold text-[#25324A] sm:text-4xl">
          Page Not Found
        </h1>
        <p className="mt-4 max-w-md leading-7 text-[#6b675c]">
          This path hasn&apos;t grown here. The page may have moved, or the
          link may have a typo — head back home or browse the latest
          harvests instead.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#25324A] px-6 font-semibold text-white transition hover:bg-[#B65F45]"
          >
            <Home size={18} />
            Back to Home
          </Link>
          <Link
            href="/batches"
            className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#d8d2c4] bg-white px-6 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA]"
          >
            <Sprout size={18} />
            Browse Harvests
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </main>
  )
}
