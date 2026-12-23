import Link from "next/link"
import {
  ArrowRight,
  ClipboardList,
  Leaf,
  Search,
  ShieldCheck,
  Sprout,
  Tag,
  Tractor,
  Truck,
} from "lucide-react"

// Static marketing copy already used across the homepage/footer —
// no data fetching and no invented company details here.
const steps = [
  {
    icon: Search,
    step: "Step 1",
    title: "Explore Harvests",
    description:
      "Browse upcoming harvests from verified farmer groups across Bangladesh.",
  },
  {
    icon: ClipboardList,
    step: "Step 2",
    title: "Pre-Order & Pay",
    description:
      "Choose your desired quantity and securely pre-order before harvest.",
  },
  {
    icon: Truck,
    step: "Step 3",
    title: "Receive Fresh Produce",
    description:
      "Your selected harvest is prepared and delivered to your doorstep.",
  },
]

const benefits = [
  {
    icon: Tractor,
    title: "Direct from Farmers",
    description:
      "Connect with verified farmers and reduce unnecessary middlemen.",
  },
  {
    icon: Tag,
    title: "Transparent Pricing",
    description: "Know the price and quantity before placing your pre-order.",
  },
  {
    icon: Leaf,
    title: "Fresh Seasonal Produce",
    description:
      "Discover seasonal harvests before they reach traditional markets.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Online Payments",
    description: "Pay securely through our integrated payment gateway.",
  },
]

export default function AboutPage() {
  return (
    <main className="bg-[#F4F1EA]">
      {/* Hero */}
      <section className="bg-[#25324A]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-[#E7A75B] ring-1 ring-white/20">
              <Sprout size={16} />
              About KrishiHaat
            </p>
            <h1 className="mt-6 text-4xl leading-tight font-bold text-white sm:text-5xl">
              Connecting Farmers Directly With{" "}
              <span className="text-[#E7A75B]">Families</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-gray-200">
              KrishiHaat is a farm-to-home harvest pre-order platform.
              Verified farmer groups and agricultural operators publish
              their upcoming harvests, and buyers across Bangladesh can
              pre-order fresh produce before harvest day.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/batches"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#E7A75B] px-6 font-semibold text-[#25324A] transition hover:bg-[#B65F45] hover:text-white"
              >
                Explore Harvests
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/30 bg-white/5 px-6 font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                <Tractor size={18} />
                Become an Operator
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* What we do */}
      <section aria-label="What KrishiHaat does" className="py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold tracking-wide text-[#B65F45] uppercase">
              What we do
            </p>
            <h2 className="mt-3 text-3xl font-bold text-[#25324A] sm:text-4xl">
              Fresh harvests, straight from farmers
            </h2>
            <p className="mt-4 leading-7 text-[#6b675c]">
              Traditional markets put distance — and middlemen — between
              farmers and families. KrishiHaat removes that distance:
              operators list an upcoming harvest with its quantity, price
              per kilogram, district, and harvest date; buyers reserve
              their share and pay securely online; and the farmer picks
              to order, so produce is harvested fresh instead of sitting
              in storage.
            </p>
          </div>

          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            <div
              className="absolute top-10 right-[16%] left-[16%] hidden border-t-2 border-dashed border-[#B65F45]/30 md:block"
              aria-hidden="true"
            />
            {steps.map((step) => {
              const Icon = step.icon
              return (
                <div
                  key={step.title}
                  className="relative rounded-2xl border border-[#e8e2d8] bg-white p-6 text-center shadow-sm transition hover:shadow-md sm:p-8"
                >
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#B65F45] px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">
                    {step.step}
                  </span>
                  <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#25324A] text-[#E7A75B] shadow-md">
                    <Icon size={34} />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-[#25324A]">
                    {step.title}
                  </h3>
                  <p className="mt-2 leading-6 text-[#6b675c]">
                    {step.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Why choose KrishiHaat */}
      <section aria-label="Why choose KrishiHaat" className="bg-white py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-[#B65F45] uppercase">
              The KrishiHaat promise
            </p>
            <h2 className="mt-3 text-3xl font-bold text-[#25324A] sm:text-4xl">
              Why Choose KrishiHaat?
            </h2>
            <p className="mt-4 leading-7 text-[#6b675c]">
              A simpler, fairer way to buy fresh produce — for families and
              farmers alike.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit) => {
              const Icon = benefit.icon
              return (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-[#e8e2d8] bg-[#F4F1EA] p-6 transition hover:-translate-y-1 hover:shadow-md"
                >
                  <span className="inline-flex rounded-xl bg-[#25324A]/5 p-3 text-[#B65F45]">
                    <Icon size={24} />
                  </span>
                  <h3 className="mt-4 font-bold text-[#25324A]">
                    {benefit.title}
                  </h3>
                  <p className="mt-2 leading-6 text-[#6b675c]">
                    {benefit.description}
                  </p>
                </div>
              )
            })}
          </div>

          <div className="mt-12 text-center">
            <Link
              href="/batches"
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#25324A] px-6 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <Sprout size={18} />
              Browse Harvest Batches
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
