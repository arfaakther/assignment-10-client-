"use client"

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  AlertCircle,
  AlertTriangle,
  CircleCheck,
  Info,
  X,
  type LucideIcon,
} from "lucide-react"

// Lightweight toast notifications for the whole app (public pages and
// all dashboards), mounted once in the root layout. No extra dependency:
// contexts state + timers here, KrishiHaat colors/components throughout.
// Toasts are only ever fired AFTER the backend confirms an action —
// callers must not show success optimistically.

export type ToastType = "success" | "error" | "warning" | "info"

export interface ToastOptions {
  // How long the toast stays before auto-dismissing (ms). Defaults:
  // errors/warnings 6000, success/info 4500.
  duration?: number
}

export interface ToastApi {
  notify: (type: ToastType, message: string, options?: ToastOptions) => void
  success: (message: string, options?: ToastOptions) => void
  error: (message: string, options?: ToastOptions) => void
  warning: (message: string, options?: ToastOptions) => void
  info: (message: string, options?: ToastOptions) => void
  dismiss: (id: number) => void
}

interface ToastItem {
  id: number
  type: ToastType
  message: string
  duration: number
}

const ToastContext = createContext<ToastApi | null>(null)

const MAX_TOASTS = 4

const DEFAULT_DURATIONS: Record<ToastType, number> = {
  success: 4500,
  error: 6000,
  warning: 5500,
  info: 4500,
}

const TOAST_STYLES: Record<
  ToastType,
  { icon: LucideIcon; iconClass: string; borderClass: string }
> = {
  success: {
    icon: CircleCheck,
    iconClass: "bg-emerald-50 text-emerald-700",
    borderClass: "border-emerald-200",
  },
  error: {
    icon: AlertCircle,
    iconClass: "bg-red-50 text-red-600",
    borderClass: "border-red-200",
  },
  warning: {
    icon: AlertTriangle,
    iconClass: "bg-amber-50 text-amber-700",
    borderClass: "border-amber-200",
  },
  info: {
    icon: Info,
    iconClass: "bg-[#25324A]/5 text-[#25324A]",
    borderClass: "border-[#e8e2d8]",
  },
}

// Fallback when a component somehow renders outside the provider:
// notifications become no-ops instead of crashing the page.
const NOOP_TOAST_API: ToastApi = {
  notify: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  dismiss: () => {},
}

export function useToast(): ToastApi {
  return useContext(ToastContext) ?? NOOP_TOAST_API
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const nextIdRef = useRef(1)

  const clearTimer = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
  }, [])

  const dismiss = useCallback(
    (id: number) => {
      clearTimer(id)
      setToasts((prev) => prev.filter((item) => item.id !== id))
    },
    [clearTimer]
  )

  const scheduleDismiss = useCallback(
    (id: number, duration: number) => {
      clearTimer(id)
      const timer = setTimeout(() => dismiss(id), duration)
      timersRef.current.set(id, timer)
    },
    [clearTimer, dismiss]
  )

  const notify = useCallback(
    (type: ToastType, message: string, options?: ToastOptions) => {
      const text = message.trim()
      if (!text) return
      const id = nextIdRef.current++
      const duration = options?.duration ?? DEFAULT_DURATIONS[type]
      const item: ToastItem = { id, type, message: text, duration }

      setToasts((prev) => {
        const next = [...prev, item]
        // Keep the stack bounded: silently drop the oldest extras.
        while (next.length > MAX_TOASTS) {
          const dropped = next.shift()
          if (dropped) clearTimer(dropped.id)
        }
        return next
      })
      scheduleDismiss(id, duration)
    },
    [clearTimer, scheduleDismiss]
  )

  // Stable API object for the provider's lifetime (callbacks above are
  // themselves stable, so this never needs rebuilding).
  const [api] = useState<ToastApi>(() => ({
    notify,
    success: (message, options) => notify("success", message, options),
    error: (message, options) => notify("error", message, options),
    warning: (message, options) => notify("warning", message, options),
    info: (message, options) => notify("info", message, options),
    dismiss,
  }))

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Toast viewport: bottom-right on desktop, full-width strip on
          mobile. Pointer events pass through except on the cards. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-96"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type]
          const Icon = style.icon
          const isUrgent = item.type === "error" || item.type === "warning"
          return (
            <div
              key={item.id}
              role={isUrgent ? "alert" : "status"}
              onMouseEnter={() => clearTimer(item.id)}
              onMouseLeave={() => scheduleDismiss(item.id, item.duration)}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-4 shadow-lg shadow-[#25324A]/10 motion-safe:animate-toast-in ${style.borderClass}`}
            >
              <span
                className={`inline-flex shrink-0 rounded-lg p-2 ${style.iconClass}`}
              >
                <Icon size={18} />
              </span>
              <p className="min-w-0 flex-1 text-sm leading-6 font-medium break-words text-[#25324A]">
                {item.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-md p-1 text-[#6b675c] transition hover:bg-[#F4F1EA] hover:text-[#25324A]"
              >
                <X size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
