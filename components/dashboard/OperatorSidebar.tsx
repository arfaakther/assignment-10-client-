"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bot,
  ClipboardList,
  Gauge,
  Globe,
  LoaderCircle,
  LogOut,
  PackagePlus,
  Sprout,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react"

import type { AppUser } from "@/lib/auth-client"
import { UserAvatar } from "@/components/dashboard/UserAvatar"
import { ThemeToggle } from "@/components/ThemeToggle"

// Navigation items for the operator dashboard.
// "My Batches" matches exactly so "Add New Harvest" (nested under
// /batches/new) doesn't highlight both at the same time.
const navItems = [
  {
    label: "Overview",
    href: "/dashboard/operator",
    icon: Gauge,
    exact: true,
  },
  {
    label: "My Batches",
    href: "/dashboard/operator/batches",
    icon: Sprout,
    exact: true,
  },
  {
    label: "Add New Harvest",
    href: "/dashboard/operator/batches/new",
    icon: PackagePlus,
    exact: false,
  },
  {
    label: "Orders",
    href: "/dashboard/operator/orders",
    icon: ClipboardList,
    exact: false,
  },
  {
    label: "Sales & Earnings",
    href: "/dashboard/operator/sales",
    icon: TrendingUp,
    exact: false,
  },
  {
    label: "AI Assistant",
    href: "/dashboard/operator/assistant",
    icon: Bot,
    exact: false,
  },
  {
    label: "My Profile",
    href: "/dashboard/operator/profile",
    icon: UserRound,
    exact: false,
  },
  {
    label: "Back to Website",
    href: "/",
    icon: Globe,
    exact: true,
  },
]

interface OperatorSidebarProps {
  user: AppUser
  // Called when a nav link is clicked (closes the mobile drawer).
  onNavigate?: () => void
  // Mobile only: shows the close (X) button.
  onClose?: () => void
  onLogout: () => void
  isLoggingOut: boolean
  logoutError: string
}

export function OperatorSidebar({
  user,
  onNavigate,
  onClose,
  onLogout,
  isLoggingOut,
  logoutError,
}: OperatorSidebarProps) {
  const pathname = usePathname() ?? ""

  function isActive(href: string, exact: boolean): boolean {
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <aside className="flex h-full flex-col bg-[#25324A] text-white">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 pt-6 pb-2">
        <Link
          href="/dashboard/operator"
          onClick={onNavigate}
          className="flex items-center gap-2"
        >
          <span className="rounded-xl bg-white/10 p-2">
            <Sprout className="text-[#E7A75B]" size={22} />
          </span>
          <span className="text-xl font-bold">
            Krishi<span className="text-[#E7A75B]">Haat</span>
          </span>
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard menu"
            className="rounded-lg p-1.5 text-gray-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Operator dashboard"
      >
        {navItems.map((item) => {
          const Icon = item.icon
          const active = isActive(item.href, item.exact)
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-white/10 text-white"
                  : "text-gray-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon
                size={19}
                className={active ? "text-[#E7A75B]" : "text-gray-400"}
              />
              {item.label}
              {active && (
                <span className="ml-auto h-5 w-1 rounded-full bg-[#E7A75B]" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* User + Logout */}
      <div className="border-t border-white/10 px-5 py-4">
        <div className="flex items-center gap-3">
          <UserAvatar user={user} className="h-10 w-10 shrink-0 text-sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-gray-400">{user.email}</p>
            <span className="mt-1 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
              Operator
            </span>
          </div>
        </div>

        <ThemeToggle variant="sidebar" />

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="mt-4 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-300 transition hover:bg-white/5 disabled:opacity-60"
        >
          {isLoggingOut ? (
            <LoaderCircle size={18} className="animate-spin" />
          ) : (
            <LogOut size={18} />
          )}
          {isLoggingOut ? "Logging out..." : "Logout"}
        </button>
        {logoutError && (
          <p className="mt-2 text-sm text-red-300" role="alert">
            {logoutError}
          </p>
        )}
      </div>
    </aside>
  )
}
