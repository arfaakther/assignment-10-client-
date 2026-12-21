"use client"

import { usePathname } from "next/navigation"

import Navbar from "./Navbar"
import Footer from "./Footer"

// The public website chrome (Navbar + Footer).
// Dashboard routes (/dashboard/*) have their own sidebar/topbar shell,
// so the public Navbar and Footer are hidden there — this also covers
// future /dashboard/operator and /dashboard/admin routes automatically.
// Every public route (/, /login, /register, ...) keeps them as before.
export default function PublicChrome({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isDashboardRoute =
    pathname === "/dashboard" || (pathname?.startsWith("/dashboard/") ?? false)

  if (isDashboardRoute) {
    return <>{children}</>
  }

  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  )
}
