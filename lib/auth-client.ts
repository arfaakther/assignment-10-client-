import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins"

// The backend is a separate Express server, so the client talks to its origin.
// NEXT_PUBLIC_API_URL is a public URL (safe to expose to the browser) —
// it must never contain backend secrets. Defaults to the local backend.
const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

export const authClient = createAuthClient({
  baseURL: apiUrl,
  // Send the backend's session cookie on every request. Without this the
  // browser would not keep the authenticated session across origins.
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    // Tells TypeScript about the extra user fields defined on the backend
    // (this frontend and backend are separate projects, so they are listed
    // manually, per the Better Auth docs for separate client/server setups).
    inferAdditionalFields({
      user: {
        // Fields returned in the session user object. The sign-up helper
        // above deliberately allows choosing only "user" | "operator".
        role: {
          type: ["user", "operator", "admin"],
          required: false,
          defaultValue: "user",
          input: false,
        },
        isVerified: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
        // Profile fields a user can provide (e.g. during sign-up).
        phone: { type: "string", required: false },
        district: { type: "string", required: false },
        address: { type: "string", required: false },
        farmName: { type: "string", required: false },
      },
    }),
    // Matches the JWT plugin enabled on the backend: adds authClient.token()
    // for services that need a JWT instead of the session cookie.
    jwtClient(),
  ],
})

/** Roles a CropShop user can have on the backend. */
export type UserRole = "user" | "operator" | "admin"

/** Full session object returned by the backend (session + user). */
export type AppSession = typeof authClient.$Infer.Session

/** The logged-in user, including the extra backend fields typed above. */
export type AppUser = AppSession["user"]

// Official Better Auth client methods, re-exported for convenient imports.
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
  // Optional profile fields accepted by the backend on sign-up.
  phone?: string
  district?: string
  address?: string
  farmName?: string
  // Account type chosen at registration: buyer ("user") or operator only.
  // "admin" is deliberately not allowed here — promoting an account to
  // admin (or marking it verified) is always a server-side decision.
  role?: "user" | "operator"
}

/** Sign in with email and password. Call this from client components only. */
export function signInWithEmail(input: SignInWithEmailInput) {
  return authClient.signIn.email(input)
}

/** Sign up with email and password. Call this from client components only. */
export function signUpWithEmail(input: SignUpWithEmailInput) {
  return authClient.signUp.email(input)
}

/**
 * Sign in with Google. Ready to use once Google credentials are configured
 * on the backend; until then the backend will return an error.
 */
export function signInWithGoogle(callbackURL = "/") {
  return authClient.signIn.social({ provider: "google", callbackURL })
}

/** Get the current session once (not a live React hook). */
export function getCurrentSession() {
  return authClient.getSession()
}

/** Get the currently logged-in user, or null when logged out. */
export async function getCurrentUser(): Promise<AppUser | null> {
  const { data } = await authClient.getSession()
  return data?.user ?? null
}

/**
 * React hook for the current session/user in a client component.
 * `user` is null while logged out or still loading (check `isPending`).
 */
export function useCurrentUser() {
  const { data: session, isPending, error } = useSession()
  return {
    session: session ?? null,
    user: session?.user ?? null,
    isPending,
    error,
  }
}

/**
 * Get a JWT for external services that cannot use the session cookie.
 * Normal login still uses Better Auth's session cookie — do not store
 * passwords or manage cookies manually.
 */
export function getAuthToken() {
  return authClient.token()
}
