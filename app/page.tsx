import { Suspense } from "react"
import Link from "next/link"
import {
  AlertCircle,
  Apple,
  ArrowRight,
  Banana,
  Bean,
  Carrot,
  Citrus,
  ClipboardList,
  Grape,
  Info,
  Leaf,
  MapPin,
  PackageOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  Sprout,
  Tag,
  Tractor,
  Truck,
  Wheat,
  type LucideIcon,
} from "lucide-react"

import { BatchCard, type FeaturedBatch } from "@/components/home/BatchCard"
import { RefreshButton } from "@/components/home/RefreshButton"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

interface Crop {
  name?: string
  category?: string
}

// --- Server-side data fetching (real backend data only) ---

// GET /api/batches (public, open by default), newest first. Over-fetches
// so sold-out open batches (availableKg = 0) can be excluded while still
// showing up to six purchasable harvests. Returns null on any failure so
// the section can show its error state.
async function fetchFeaturedBatches(): Promise<FeaturedBatch[] | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/batches?limit=18&page=1&sort=newest`,
      { cache: "no-store" }
    )
    const json = (await response.json().catch(() => null)) as {
      success?: boolean
      data?: unknown
    } | null
    if (
      !response.ok ||
      !json ||
      json.success !== true ||
      !Array.isArray(json.data)
    ) {
      return null
    }
    return json.data
      .filter(
        (item): item is FeaturedBatch =>
          typeof item === "object" && item !== null
      )
      // Featured means orderable right now: drop batches that are sold
      // out (queue order is preserved, newest first).
      .filter(
        (batch) =>
          typeof batch.availableKg !== "number" || batch.availableKg > 0
      )
      .slice(0, 6)
  } catch {
    return null
  }
}

// GET /api/crops?limit=100 (public, active crops only).
// Returns null on any failure so the section can show its fallback state.
async function fetchCrops(): Promise<Crop[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/crops?limit=100`, {
      cache: "no-store",
    })
    const json = (await response.json().catch(() => null)) as {
      success?: boolean
      data?: unknown
    } | null
    if (
      !response.ok ||
      !json ||
      json.success !== true ||
      !Array.isArray(json.data)
    ) {
      return null
    }
    return json.data.filter(
      (item): item is Crop => typeof item === "object" && item !== null
    )
  } catch {
    return null
  }
}

// --- Shared section pieces ---

function SectionHeading({
  eyebrow,
  title,
  description,
  centered = false,
}: {
  eyebrow?: string
  title: string
  description?: string
  centered?: boolean
}) {
  return (
    <div className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && (
        <p className="text-sm font-bold tracking-wide text-[#B65F45] uppercase">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-2 text-3xl font-bold text-[#25324A]">{title}</h2>
      {description && (
        <p className="mt-3 leading-7 text-[#6b675c]">{description}</p>
      )}
    </div>
  )
}

function BatchCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-[#e8e2d8] bg-white shadow-sm"
      aria-hidden="true"
    >
      <div className="aspect-[16/10] animate-pulse bg-[#25324A]/10" />
      <div className="animate-pulse space-y-3 p-5">
        <div className="h-5 w-3/4 rounded bg-[#25324A]/10" />
        <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
        <div className="h-4 w-2/3 rounded bg-[#25324A]/10" />
        <div className="h-4 w-1/2 rounded bg-[#25324A]/10" />
        <div className="mt-5 h-10 rounded-lg bg-[#25324A]/10" />
      </div>
    </div>
  )
}

// --- Featured harvests (real batches, streamed in with Suspense) ---

async function FeaturedHarvestsSection() {
  const batches = await fetchFeaturedBatches()

  return (
    <section aria-label="Featured harvests" className="py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Fresh this season"
            title="Explore Upcoming Harvests"
            description="Pre-order fresh produce directly from verified farmers."
          />
          <Link
            href="/batches"
            className="inline-flex items-center gap-1.5 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
          >
            View all harvests
            <ArrowRight size={17} />
          </Link>
        </div>

        {batches === null ? (
          <div
            className="mt-10 flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-14 text-center shadow-sm"
            role="alert"
          >
            <span className="rounded-full bg-red-50 p-4 text-red-600">
              <AlertCircle size={32} />
            </span>
            <h3 className="mt-5 text-lg font-bold text-[#25324A]">
              Couldn&apos;t load harvests
            </h3>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              We couldn&apos;t load the latest harvests right now. Please try
              again in a moment.
            </p>
            {/* Refreshing re-runs the server fetch (the retry) */}
            <RefreshButton className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]">
              <RotateCcw size={17} />
              Try again
            </RefreshButton>
          </div>
        ) : batches.length === 0 ? (
          <div className="mt-10 flex flex-col items-center rounded-2xl border border-[#e8e2d8] bg-white px-6 py-14 text-center shadow-sm">
            <span className="rounded-full bg-[#F4F1EA] p-4 text-[#B65F45]">
              <PackageOpen size={32} />
            </span>
            <h3 className="mt-5 text-lg font-bold text-[#25324A]">
              New harvests are on the way
            </h3>
            <p className="mt-2 max-w-md leading-6 text-[#6b675c]">
              Farmers are preparing their next harvests. Check back soon — or
              browse everything currently available.
            </p>
            <Link
              href="/batches"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              <Sprout size={18} />
              Browse Harvests
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {batches.map((batch, index) => (
                <BatchCard
                  key={batch._id ?? `${batch.title ?? "batch"}-${index}`}
                  batch={batch}
                />
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link
                href="/batches"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#25324A] bg-white px-6 font-semibold text-[#25324A] transition hover:bg-[#25324A] hover:text-white"
              >
                View All Harvests
                <ArrowRight size={18} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

function FeaturedHarvestsFallback() {
  return (
    <section aria-label="Loading harvests" className="py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl animate-pulse">
          <div className="h-4 w-32 rounded bg-[#B65F45]/25" />
          <div className="mt-3 h-9 w-80 max-w-full rounded bg-[#25324A]/10" />
          <div className="mt-3 h-4 w-96 max-w-full rounded bg-[#25324A]/10" />
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <BatchCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </section>
  )
}

// --- Categories (real active categories from the crops API) ---

function getCategoryIcon(category: string): LucideIcon {
  const name = category.toLowerCase()
  if (name.includes("fruit")) return Apple
  if (name.includes("vegetable")) return Carrot
  if (
    name.includes("grain") ||
    name.includes("cereal") ||
    name.includes("rice")
  ) {
    return Wheat
  }
  if (name.includes("citrus")) return Citrus
  if (name.includes("grape")) return Grape
  if (name.includes("banana")) return Banana
  if (
    name.includes("pulse") ||
    name.includes("legume") ||
    name.includes("bean")
  ) {
    return Bean
  }
  if (
    name.includes("herb") ||
    name.includes("leaf") ||
    name.includes("spice")
  ) {
    return Leaf
  }
  return Sprout
}

async function CategoriesSection() {
  const crops = await fetchCrops()

  // Real category -> crop count, from the crops the backend returned.
  const counts = new Map<string, number>()
  if (crops) {
    for (const crop of crops) {
      const category = crop.category?.trim()
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
    }
  }
  const categories = Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <section
      aria-label="Explore by category"
      className="bg-white py-14 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          centered
          eyebrow="From our fields"
          title="Explore by Category"
          description="Start with a category and discover what's harvesting near you."
        />

        {crops === null ? (
          <div className="mx-auto mt-10 flex max-w-xl flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 px-6 py-10 text-center">
            <span className="rounded-full bg-white p-3 text-amber-700">
              <Info size={26} />
            </span>
            <p className="mt-4 font-semibold text-[#25324A]">
              Categories aren&apos;t available right now
            </p>
            <p className="mt-1 text-sm leading-6 text-[#6b675c]">
              We couldn&apos;t load categories at the moment. You can still
              browse every harvest.
            </p>
            <Link
              href="/batches"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-[#25324A] px-5 font-semibold text-white transition hover:bg-[#B65F45]"
            >
              Browse Harvests
              <ArrowRight size={17} />
            </Link>
          </div>
        ) : categories.length === 0 ? (
          <div className="mx-auto mt-10 flex max-w-xl flex-col items-center rounded-2xl border border-[#e8e2d8] bg-[#F4F1EA] px-6 py-10 text-center">
            <span className="rounded-full bg-white p-3 text-[#B65F45]">
              <Sprout size={26} />
            </span>
            <p className="mt-4 font-semibold text-[#25324A]">
              New categories are growing
            </p>
            <p className="mt-1 text-sm leading-6 text-[#6b675c]">
              Farmers haven&apos;t added crops yet. Once they do, their
              categories will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const Icon = getCategoryIcon(category.name)
              return (
                <Link
                  key={category.name}
                  href={`/batches?category=${encodeURIComponent(category.name)}`}
                  className="group flex items-center gap-4 rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#B65F45]/40 hover:shadow-md"
                >
                  <span className="rounded-xl bg-[#25324A]/5 p-3 text-[#B65F45] transition group-hover:bg-[#25324A] group-hover:text-[#E7A75B]">
                    <Icon size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-[#25324A]">
                      {category.name}
                    </span>
                    <span className="block text-sm text-[#6b675c]">
                      {category.count} {category.count === 1 ? "crop" : "crops"}
                    </span>
                  </span>
                  <ArrowRight
                    size={18}
                    className="shrink-0 text-[#B65F45] transition group-hover:translate-x-1"
                  />
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

function CategoriesFallback() {
  return (
    <section
      aria-label="Loading categories"
      className="bg-white py-14 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl animate-pulse text-center">
          <div className="mx-auto h-9 w-72 max-w-full rounded bg-[#25324A]/10" />
          <div className="mx-auto mt-3 h-4 w-96 max-w-full rounded bg-[#25324A]/10" />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl bg-[#25324A]/10"
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
    </section>
  )
}

// --- Static sections ---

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

export default function HomePage() {
  return (
    <main className="bg-[#F4F1EA]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#25324A]">
        <div className="absolute inset-0" aria-hidden="true">
          {/* Agricultural field photo (Unsplash) over the brand navy.
              The navy gradient underneath keeps the text readable even
              if the photo fails to load. */}
          <div
            className="absolute inset-0 bg-cover bg-center opacity-40"
            style={{
              backgroundImage:
                "url(https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=1600&auto=format&fit=crop)",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#25324A] via-[#25324A]/90 to-[#25324A]/45" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-[#E7A75B] ring-1 ring-white/20 motion-safe:animate-hero-rise"
              style={{ animationDelay: "0ms" }}
            >
              <Sprout size={16} />
              Farm to Home · Pre-order Fresh
            </p>
            <h1
              className="mt-6 text-4xl leading-tight font-bold text-white motion-safe:animate-hero-rise sm:text-5xl lg:text-6xl"
              style={{ animationDelay: "80ms" }}
            >
              Fresh Harvests, Straight From{" "}
              <span className="text-[#E7A75B]">Farmers</span>
            </h1>
            <p
              className="mt-5 max-w-xl text-lg leading-8 text-gray-200 motion-safe:animate-hero-rise"
              style={{ animationDelay: "160ms" }}
            >
              Discover upcoming harvests, pre-order fresh produce, and connect
              directly with trusted farmers across Bangladesh.
            </p>
            <div
              className="mt-8 flex flex-wrap gap-3 motion-safe:animate-hero-rise"
              style={{ animationDelay: "240ms" }}
            >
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
            <ul
              className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-200 motion-safe:animate-hero-rise"
              style={{ animationDelay: "320ms" }}
            >
              <li className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#E7A75B]" />
                Verified farmer groups
              </li>
              <li className="flex items-center gap-2">
                <MapPin size={16} className="text-[#E7A75B]" />
                Across Bangladesh
              </li>
              <li className="flex items-center gap-2">
                <Sprout size={16} className="text-[#E7A75B]" />
                Seasonal pre-orders
              </li>
            </ul>
          </div>

          {/* Floating highlight card on large screens */}
          <div
            className="absolute right-10 bottom-10 hidden max-w-xs rounded-2xl bg-white/10 p-5 text-white ring-1 ring-white/20 backdrop-blur motion-safe:animate-hero-rise xl:block"
            style={{ animationDelay: "400ms" }}
          >
            <p className="flex items-center gap-2 font-bold">
              <Sprout size={18} className="text-[#E7A75B]" />
              Pre-order Fresh
            </p>
            <p className="mt-2 text-sm leading-6 text-gray-200">
              Reserve your share before harvest day — farmers pick to order, so
              nothing goes to waste.
            </p>
          </div>
        </div>
      </section>

      {/* Featured harvests (real backend data) */}
      <Suspense fallback={<FeaturedHarvestsFallback />}>
        <FeaturedHarvestsSection />
      </Suspense>

      {/* How it works */}
      <section id="how-it-works" className="bg-white py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            centered
            eyebrow="Simple process"
            title="How KrishiHaat Works"
            description="Getting fresh harvests from farmers has never been easier."
          />

          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            {/* Connector line (desktop) */}
            <div
              className="absolute top-10 right-[16%] left-[16%] hidden border-t-2 border-dashed border-[#B65F45]/30 md:block"
              aria-hidden="true"
            />
            {steps.map((step) => {
              const Icon = step.icon
              return (
                <div
                  key={step.title}
                  className="relative rounded-2xl border border-[#e8e2d8] bg-[#F4F1EA] p-6 text-center transition hover:shadow-md sm:p-8"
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
      <section aria-label="Why choose KrishiHaat" className="py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            centered
            eyebrow="The KrishiHaat promise"
            title="Why Choose KrishiHaat?"
            description="A simpler, fairer way to buy fresh produce — for families and farmers alike."
          />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit) => {
              const Icon = benefit.icon
              return (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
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
        </div>
      </section>

      {/* Categories (real active categories from the crops API) */}
      <Suspense fallback={<CategoriesFallback />}>
        <CategoriesSection />
      </Suspense>

     
    </main>
  )
}
