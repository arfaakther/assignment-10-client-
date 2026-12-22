"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ChevronRight, Menu } from "lucide-react"

import { signOut, useSession } from "@/lib/auth-client"

import { UserSidebar } from "@/components/dashboard/UserSidebar"

// Page title for the topbar breadcrumb, derived from the current route.
function getSectionTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/user/assistant")) return "AI Assistant"
  if (pathname.startsWith("/dashboard/user/profile")) return "My Profile"
  if (pathname.startsWith("/dashboard/user/orders")) return "My Orders"
  if (pathname.startsWith("/dashboard/user/payments")) return "Payments"
  if (pathname.startsWith("/dashboard/user")) return "Overview"
  return "Dashboard"
}

// Brief loading shell shown while the session is checked or a redirect
// is happening, so protected content never flashes for the wrong user.
function DashboardLoading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl animate-pulse p-4 sm:p-6 lg:p-8"
      aria-hidden="true"
    >
      <div className="h-10 w-64 rounded bg-[#25324A]/10" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-32 rounded-2xl bg-[#25324A]/10" />
        ))}
      </div>
      <div className="mt-6 h-64 rounded-2xl bg-[#25324A]/10" />
    </div>
  )
}

export default function UserDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname() ?? "/dashboard/user"
  const { data: sessionData, isPending, refetch } = useSession()
  const user = sessionData?.user ?? null

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState("")

  // Only buyers belong in this dashboard. Everyone else is sent to the
  // right place. NOTE: this is client-side protection (the backend is a
  // separate Express server, so there is no Next.js server session to
  // check against). Real protection must also live on the backend API —
  // see the project report for the details.
  const isAllowed =
    Boolean(user) && user?.role !== "operator" && user?.role !== "admin"

  useEffect(() => {
    if (isPending) return
    if (!user) {
      router.replace("/login?callbackURL=/dashboard/user")
    } else if (user.role === "operator") {
      router.replace("/dashboard/operator")
    } else if (user.role === "admin") {
      router.replace("/dashboard/admin")
    }
  }, [isPending, user, router])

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
      // Update the session everywhere (topbar/sidebar), then go to login.
      // The guard above would redirect anyway; this just makes it instant.
      await refetch()
      setSidebarOpen(false)
      router.replace("/login?callbackURL=/dashboard/user")
    } catch {
      setLogoutError(
        "Could not log out. Please check your connection and try again."
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  // While checking the session (or redirecting the wrong role), show only
  // the loading shell — dashboard content is not rendered yet.
  if (isPending || !user || !isAllowed) {
    return (
      <div className="min-h-screen bg-[#F4F1EA]">
        <DashboardLoading />
      </div>
    )
  }

  const sectionTitle = getSectionTitle(pathname)
  const sidebarProps = {
    user,
    onLogout: handleLogout,
    isLoggingOut,
    logoutError,
  }

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      <div className="mx-auto flex w-full max-w-[1600px]">
        {/* Desktop sidebar. The public Navbar is hidden on dashboard
            routes (see app/components/PublicChrome.tsx), so this sticks
            to the top of the viewport. */}
        <div className="sticky top-0 hidden h-screen w-72 shrink-0 lg:block">
          <UserSidebar {...sidebarProps} />
        </div>

        {/* Mobile sidebar drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-[#25324A]/60"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
              <UserSidebar
                {...sidebarProps}
                onNavigate={() => setSidebarOpen(false)}
                onClose={() => setSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Main column */}
        <div className="min-w-0 flex-1">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#e8e2d8] bg-[#F4F1EA]/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open dashboard menu"
                className="rounded-lg border border-[#e8e2d8] bg-white p-2 text-[#25324A] transition hover:bg-[#F4F1EA] lg:hidden"
              >
                <Menu size={20} />
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-sm"
              >
                <span className="text-[#6b675c]">Dashboard</span>
                <ChevronRight
                  size={15}
                  className="text-[#6b675c]"
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#25324A]">
                  {sectionTitle}
                </span>
              </nav>
            </div>

            <div className="flex items-center gap-3"></div>
          </header>

          <main className="p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  )
}
