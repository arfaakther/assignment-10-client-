"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowRight,
  Info,
  PackageCheck,
  PackagePlus,
  RotateCcw,
  Scale,
  Sprout,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useSession } from "@/lib/auth-client"
import {
  OperatorSalesApiError,
  operatorSalesFetch,
  type SalesOverview,
} from "@/lib/operator-sales-api"

function formatNumber(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US")
    : "—"
}

function formatAmount(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—"
}

export default function OperatorDashboardOverviewPage() {
  const router = useRouter()
  const pathname = usePathname()
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "there"
  const isVerified = user?.isVerified === true

  // Real statistics from the existing sales overview endpoint
  // (GET /api/operator/sales/overview) — paid-order revenue/quantity are
  // server-calculated; never hardcoded here.
  const [overview, setOverview] = useState<SalesOverview | null>(null)
  const [isLoadingStats, setIsLoadingStats] = useState(true)
  const [statsError, setStatsError] = useState("")
  // 403 = sales statistics need a verified operator (the banner above
  // explains it); show dashed cards instead of a scary error.
  const [statsNeedsVerification, setStatsNeedsVerification] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadStats() {
      setIsLoadingStats(true)
      setStatsError("")
      setStatsNeedsVerification(false)
      try {
        const { data } = await operatorSalesFetch<SalesOverview>(
          "/api/operator/sales/overview"
        )
        if (!cancelled) setOverview(data)
      } catch (error) {
        if (cancelled) return
        if (error instanceof OperatorSalesApiError && error.status === 401) {
          const callback = pathname ?? "/dashboard/operator"
          router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
          return
        }
        if (error instanceof OperatorSalesApiError && error.status === 403) {
          setStatsNeedsVerification(true)
          setOverview(null)
          return
        }
        setOverview(null)
        setStatsError(
          error instanceof OperatorSalesApiError
            ? error.message
            : "Something went wrong. Please try again."
        )
      } finally {
        if (!cancelled) setIsLoadingStats(false)
      }
    }

    loadStats()
    return () => {
      cancelled = true
    }
    // router/pathname are stable for this dashboard route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  const statCards = [
    {
      label: "Total Batches",
      value: formatNumber(overview?.totalBatches),
      icon: Sprout,
      note: "All batches you have published",
    },
    {
      label: "Open Batches",
      value: formatNumber(overview?.totalActiveBatches),
      icon: PackageCheck,
      note: "Currently open for pre-orders",
    },
    {
      label: "Total KG Sold",
      value:
        overview !== null
          ? `${formatNumber(overview.totalQuantitySold)} kg`
          : "—",
      icon: Scale,
      note: "From successfully paid orders",
    },
    {
      label: "Total Revenue (BDT)",
      value:
        overview !== null ? `৳${formatAmount(overview.totalRevenue)}` : "—",
      icon: Wallet,
      note: "Gross paid sales, incl. delivery charges",
    },
  ]

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <section className="overflow-hidden rounded-3xl bg-[#25324A] p-6 text-white sm:p-8">
        <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[#E7A75B] uppercase">
          <Sprout size={16} />
          Operator Dashboard
        </p>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          Welcome{user ? `, ${firstName}` : ""}!
        </h1>
        <p className="mt-3 max-w-xl leading-7 text-gray-300">
          Publish your upcoming harvests and let buyers across Bangladesh
          pre-order them before harvest day.
        </p>
        {user?.farmName?.trim() && (
          <p className="mt-3 text-sm text-gray-300">
            Farming as{" "}
            <span className="font-semibold text-white">{user.farmName}</span>
          </p>
        )}
      </section>

      {!isVerified && (
        <p
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          role="note"
        >
          <Info size={17} className="mt-0.5 shrink-0" />
          Your operator account is not verified yet. An admin needs to verify
          you before you can publish harvests — the create form below explains
          more.
        </p>
      )}

      {/* Statistics (real values from the sales overview API) */}
      <section aria-label="Operator statistics">
        {isLoadingStats ? (
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            aria-hidden="true"
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl bg-[#25324A]/10"
              />
            ))}
          </div>
        ) : statsError ? (
          <div
            className="flex flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-10 text-center shadow-sm"
            role="alert"
          >
            <span className="rounded-full bg-red-50 p-3 text-red-600">
              <AlertCircle size={26} />
            </span>
            <p className="mt-4 max-w-md font-medium text-[#25324A]">
              Couldn&apos;t load your statistics
            </p>
            <p className="mt-1 max-w-md text-sm leading-6 text-[#6b675c]">
              {statsError}
            </p>
            <Button
              type="button"
              size="lg"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-5 h-11 bg-[#25324A] px-6 font-semibold text-white hover:bg-[#B65F45]"
            >
              <RotateCcw size={17} />
              Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {statCards.map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-sm transition hover:shadow-md"
                  >
                    <span className="inline-flex rounded-xl bg-[#25324A]/5 p-2.5 text-[#B65F45]">
                      <Icon size={22} />
                    </span>
                    <p className="mt-4 text-2xl font-bold break-words text-[#25324A]">
                      {card.value}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#25324A]">
                      {card.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[#6b675c]">
                      {statsNeedsVerification
                        ? "Available after verification"
                        : card.note}
                    </p>
                  </div>
                )
              })}
            </div>
            {statsNeedsVerification && (
              <p className="mt-3 text-sm text-[#6b675c]" role="note">
                Sales statistics are shown to verified operators. Once an
                admin verifies your account, your batch counts, quantity sold
                and revenue will appear here.
              </p>
            )}
          </>
        )}
      </section>

      {/* Quick actions */}
      <section aria-label="Quick actions" className="grid gap-5 sm:grid-cols-2">
        <Link
          href="/dashboard/operator/batches/new"
          className="group rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#B65F45]/40 hover:shadow-md"
        >
          <span className="inline-flex rounded-xl bg-[#25324A]/5 p-3 text-[#B65F45] transition group-hover:bg-[#25324A] group-hover:text-[#E7A75B]">
            <PackagePlus size={26} />
          </span>
          <h2 className="mt-4 flex items-center gap-2 font-bold text-[#25324A]">
            Add New Harvest
            <ArrowRight
              size={17}
              className="text-[#B65F45] transition group-hover:translate-x-1"
            />
          </h2>
          <p className="mt-2 leading-6 text-[#6b675c]">
            Create a new harvest batch with crop, quantity, price and harvest
            date — it will appear on the marketplace right away.
          </p>
        </Link>

        <Link
          href="/dashboard/operator/batches"
          className="group rounded-2xl border border-[#e8e2d8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#B65F45]/40 hover:shadow-md"
        >
          <span className="inline-flex rounded-xl bg-[#25324A]/5 p-3 text-[#B65F45] transition group-hover:bg-[#25324A] group-hover:text-[#E7A75B]">
            <Sprout size={26} />
          </span>
          <h2 className="mt-4 flex items-center gap-2 font-bold text-[#25324A]">
            My Batches
            <ArrowRight
              size={17}
              className="text-[#B65F45] transition group-hover:translate-x-1"
            />
          </h2>
          <p className="mt-2 leading-6 text-[#6b675c]">
            See every harvest batch you have published and how much quantity is
            still available on each one.
          </p>
        </Link>
      </section>
    </div>
  )
}
