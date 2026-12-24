
import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins"

// Auth requests go to THIS site's own origin (same-origin), NOT directly
// to the backend domain. Next.js rewrites /api/auth/* to the Express
// backend server-side (see next.config.ts), so the browser only ever
// talks to the frontend domain for auth.
//
// Why: the frontend and backend are on different vercel.app domains,
// which browsers treat as different sites. A session/OAuth-state cookie
// set by the backend domain during a cross-site fetch is unreliable —
// browsers drop it or refuse to send it back with SameSite=Lax — so
// login appeared to work but the session vanished immediately.
// Same-origin cookies are first-party and work with the safe Lax default.
//
// NEXT_PUBLIC_API_URL is intentionally NOT used here. It is only for the
// data APIs (lib/*-api.ts), which call the backend directly with a
// Bearer JWT and therefore do not depend on cookies.
const authBaseURL =
  typeof window !== "undefined" ? window.location.origin : undefined

export const authClient = createAuthClient({
  baseURL: authBaseURL,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: ["user", "operator", "admin"],
          required: false,
          defaultValue: "user",
          // Must match the backend (src/modules/auth/auth.js: input: true)
          // so a sign-up can actually send role "user" or "operator".
          // This is safe against privilege escalation: the backend create
          // hook only ever accepts "user"/"operator" and forces anything
          // else (e.g. a forged "admin") back to "user".
          input: true,
        },
        isVerified: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
        phone: { type: "string", required: false },
        district: { type: "string", required: false },
        address: { type: "string", required: false },
        farmName: { type: "string", required: false },
      },
    }),
    jwtClient(),
  ],
})

export type UserRole = "user" | "operator" | "admin"
export type AppSession = typeof authClient.$Infer.Session
export type AppUser = AppSession["user"]

export const { signIn, signUp, signOut, useSession, getSession } = authClient

export interface SignInWithEmailInput {
  email: string
  password: string
  callbackURL?: string
  rememberMe?: boolean
}

export interface SignUpWithEmailInput {
  name: string
  email: string
  password: string
  image?: string
  callbackURL?: string
  phone?: string
  district?: string
  address?: string
  farmName?: string
  role?: "user" | "operator"
}

export function signInWithEmail(input: SignInWithEmailInput) {
  return authClient.signIn.email(input)
}

export function signUpWithEmail(input: SignUpWithEmailInput) {
  return authClient.signUp.email(input)
}

// callbackURL is where the backend sends the browser after Google
// sign-in. Because auth is same-origin now, a relative path like "/"
// correctly means the frontend home page. The login page passes an
// absolute frontend URL, which also works.
export function signInWithGoogle(callbackURL = "/") {
  return authClient.signIn.social({ provider: "google", callbackURL })
}

export function getCurrentSession() {
  return authClient.getSession()
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const { data } = await authClient.getSession()
  return data?.user ?? null
}

export function useCurrentUser() {
  const { data: session, isPending, error } = useSession()
  return {
    session: session ?? null,
    user: session?.user ?? null,
    isPending,
    error,
  }
}

export function getAuthToken() {
  return authClient.token()
}
