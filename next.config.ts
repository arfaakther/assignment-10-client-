
import type { NextConfig } from "next"

// Server-side only (never sent to the browser): the Express backend
// origin that /api/auth/* is proxied to. This proxy is what makes auth
// cookies first-party (see lib/auth-client.ts) — the browser calls the
// frontend origin, Next.js forwards the request, cookies, and the
// backend's Set-Cookie responses between the two servers.
//
// Resolution order: explicit BACKEND_URL, then NEXT_PUBLIC_API_URL
// (the same backend origin the data APIs use), then the production
// backend. In Vercel set BACKEND_URL=https://krishi-haat-virid.vercel.app;
// locally set BACKEND_URL=http://localhost:5000 in .env.local.
const backendUrl = (
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://krishi-haat-virid.vercel.app"
).replace(/\/+$/, "")

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${backendUrl}/api/auth/:path*`,
      },
    ]
  },
}

export default nextConfig

