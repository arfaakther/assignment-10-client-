"use client"

import Link from "next/link"
import { ArrowRight, Info, PackagePlus, Sprout } from "lucide-react"

import { useSession } from "@/lib/auth-client"

export default function OperatorDashboardOverviewPage() {
  const { data: sessionData } = useSession()
  const user = sessionData?.user ?? null
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "there"
  const isVerified = user?.isVerified === true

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
