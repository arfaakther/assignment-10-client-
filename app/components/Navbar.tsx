"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Sprout,
  UserRound,
  X,
} from "lucide-react"

import { signOut, useSession } from "@/lib/auth-client"
import type { AppUser, UserRole } from "@/lib/auth-client"
import { ThemeToggle } from "@/components/ThemeToggle"

// The Dashboard link always goes to the page for the user's own role.
// Unknown/missing roles safely fall back to the buyer ("user") dashboard.
function getDashboardPath(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "/dashboard/operator"
    case "admin":
      return "/dashboard/admin"
    default:
      return "/dashboard/user"
  }
}

// The Profile link always goes to the profile page for the user's own
// role. Unknown/missing roles safely fall back to the buyer profile.
function getProfilePath(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "/dashboard/operator/profile"
    case "admin":
      return "/dashboard/admin/profile"
    default:
      return "/dashboard/user/profile"
  }
}

// Friendly badge label for a role ("user" accounts are called "Buyer").
function getRoleLabel(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "Operator"
    case "admin":
      return "Admin"
    default:
      return "Buyer"
  }
}

function getRoleBadgeClass(role: UserRole | null | undefined): string {
  switch (role) {
    case "operator":
      return "bg-amber-50 text-amber-700"
    case "admin":
      return "bg-red-50 text-red-700"
    default:
      return "bg-emerald-50 text-emerald-700"
  }
}

// "Rahim Uddin" -> "RU", "Rahim" -> "R", email only -> first letter.
function getInitials(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase()
  }
  if (words.length === 1) {
    return words[0][0].toUpperCase()
  }
  return email.trim().charAt(0).toUpperCase() || "?"
}

// Shows the uploaded profile image when available, otherwise initials.
function UserAvatar({
  user,
  className = "h-9 w-9 text-sm",
}: {
  user: AppUser
  className?: string
}) {
  if (user.image && user.image.trim()) {
    return (
      // Plain <img> so any avatar URL (Google, backend uploads) works
      // without extra next.config image-domain settings.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt=""
        className={`${className} rounded-full object-cover`}
      />
    )
  }
  return (
    <span
      className={`${className} flex items-center justify-center rounded-full bg-[#25324A] font-bold text-white`}
      aria-hidden="true"
    >
      {getInitials(user.name, user.email)}
    </span>
  )
}

export default function Navbar() {
  const router = useRouter()
  const { data: session, isPending, refetch } = useSession()
  const user = session?.user ?? null

  const [menuOpen, setMenuOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState("")
  const dropdownRef = useRef<HTMLDivElement>(null)

  const dashboardPath = getDashboardPath(user?.role)
  const profilePath = getProfilePath(user?.role)

  // Close the account dropdown when clicking outside it or pressing Escape.
  useEffect(() => {
    if (!dropdownOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false)
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setDropdownOpen(false)
    }

    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleEscape)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [dropdownOpen])

  async function handleLogout() {
    if (isLoggingOut) return
    setLogoutError("")
    setIsLoggingOut(true)
    try {
      const { error } = await signOut()
      if (error) {
        setLogoutError(error.message ?? "Could not log out. Please try again.")
        return
      }
      // Refresh the session so this Navbar switches back to logged-out
      // immediately, then send the user to the home page.
      await refetch()
      setDropdownOpen(false)
      setMenuOpen(false)
      router.push("/")
    } catch {
      setLogoutError(
        "Could not log out. Please check your connection and try again."
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  const links = [
    { name: "Home", href: "/" },
    { name: "Explore Harvests", href: "/batches" },
    { name: "How It Works", href: "/#how-it-works" },
    { name: "About", href: "/about" },
    { name: "AI Assistant", href: "/ai-assistant" },
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-[#e8e2d8] bg-[#F4F1EA]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="rounded-xl bg-[#25324A] p-2">
            <Sprout className="text-[#E7A75B]" size={25} />
          </div>
          <span className="text-2xl font-bold text-[#25324A]">
            Krishi<span className="text-[#B65F45]">Haat</span>
          </span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="text-sm font-medium text-[#25324A] transition hover:text-[#B65F45]"
            >
              {link.name}
            </Link>
          ))}
        </div>

        {/* Desktop Auth Section */}
        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {isPending ? (
            // Session still loading: reserved-size placeholder so logged-in
            // users don't briefly see Login/Get Started (no layout flash).
            <div className="flex items-center gap-2" aria-hidden="true">
              <div className="h-9 w-9 animate-pulse rounded-full bg-[#25324A]/10" />
              <div className="h-9 w-16 animate-pulse rounded-full bg-[#25324A]/10" />
            </div>
          ) : user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                aria-haspopup="menu"
                aria-expanded={dropdownOpen}
                aria-label="Account menu"
                className="flex items-center gap-1.5 rounded-full p-1 text-[#25324A] transition hover:bg-[#25324A]/5"
              >
                <UserAvatar user={user} />
                <ChevronDown
                  size={16}
                  className={`transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              {dropdownOpen && (
                <div
                  role="menu"
                  className="absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-[#e8e2d8] bg-white p-2 shadow-xl shadow-[#25324A]/10"
                >
                  {/* Account info */}
                  <div className="flex items-center gap-3 border-b border-[#e8e2d8] px-3 py-3">
                    <UserAvatar
                      user={user}
                      className="h-11 w-11 shrink-0 text-base"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#25324A]">
                        {user.name}
                      </p>
                      <p className="truncate text-sm text-[#6b675c]">
                        {user.email}
                      </p>
                      <span
                        className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${getRoleBadgeClass(user.role)}`}
                      >
                        {getRoleLabel(user.role)}
                      </span>
                    </div>
                  </div>

                  <div className="py-2">
                    <Link
                      href={dashboardPath}
                      role="menuitem"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#25324A] transition hover:bg-[#F4F1EA]"
                    >
                      <LayoutDashboard size={18} className="text-[#B65F45]" />
                      Dashboard
                    </Link>
                    <Link
                      href={profilePath}
                      role="menuitem"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#25324A] transition hover:bg-[#F4F1EA]"
                    >
                      <UserRound size={18} className="text-[#B65F45]" />
                      Profile
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#B65F45] transition hover:bg-[#F4F1EA] disabled:opacity-60"
                    >
                      {isLoggingOut ? (
                        <LoaderCircle size={18} className="animate-spin" />
                      ) : (
                        <LogOut size={18} />
                      )}
                      {isLoggingOut ? "Logging out..." : "Logout"}
                    </button>
                    {logoutError && (
                      <p
                        className="px-3 pb-2 text-sm text-red-600"
                        role="alert"
                      >
                        {logoutError}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-4 py-2 font-semibold text-[#25324A] hover:text-[#B65F45]"
              >
                Login
              </Link>

              <Link
                href="/register"
                className="rounded-lg bg-[#25324A] px-5 py-2.5 font-semibold text-white transition hover:bg-[#B65F45]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile: theme toggle + menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="text-[#25324A] md:hidden"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="border-t border-[#e8e2d8] bg-[#F4F1EA] px-6 py-5 md:hidden">
          <div className="flex flex-col gap-5">
            {links.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="font-medium text-[#25324A] hover:text-[#B65F45]"
              >
                {link.name}
              </Link>
            ))}

            {isPending ? (
              // Same reserved placeholder idea as desktop, for the mobile menu.
              <div className="space-y-3" aria-hidden="true">
                <div className="h-11 w-40 animate-pulse rounded-full bg-[#25324A]/10" />
                <div className="h-5 w-32 animate-pulse rounded bg-[#25324A]/10" />
                <div className="h-12 animate-pulse rounded-lg bg-[#25324A]/10" />
              </div>
            ) : user ? (
              <>
                {/* Account info */}
                <div className="flex items-center gap-3 border-t border-[#e8e2d8] pt-4">
                  <UserAvatar
                    user={user}
                    className="h-11 w-11 shrink-0 text-base"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#25324A]">
                      {user.name}
                    </p>
                    <p className="truncate text-sm text-[#6b675c]">
                      {user.email}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${getRoleBadgeClass(user.role)}`}
                    >
                      {getRoleLabel(user.role)}
                    </span>
                  </div>
                </div>

                <Link
                  href={dashboardPath}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 font-medium text-[#25324A] hover:text-[#B65F45]"
                >
                  <LayoutDashboard size={19} className="text-[#B65F45]" />
                  Dashboard
                </Link>
                <Link
                  href={profilePath}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 font-medium text-[#25324A] hover:text-[#B65F45]"
                >
                  <UserRound size={19} className="text-[#B65F45]" />
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex items-center gap-3 text-left font-semibold text-[#B65F45] disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <LoaderCircle size={19} className="animate-spin" />
                  ) : (
                    <LogOut size={19} />
                  )}
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </button>
                {logoutError && (
                  <p className="text-sm text-red-600" role="alert">
                    {logoutError}
                  </p>
                )}
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="font-semibold text-[#25324A]"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg bg-[#25324A] px-5 py-3 text-center font-semibold text-white"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
