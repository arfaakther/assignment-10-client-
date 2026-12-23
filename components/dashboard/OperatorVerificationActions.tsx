"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { BadgeCheck, Ban, LoaderCircle, X } from "lucide-react"

import { AdminApiError, adminFetch, type AdminUser } from "@/lib/admin-api"
import { useToast } from "@/lib/toast"

type DialogMode = "approve" | "reject" | "unverify"

// Approve / Reject / Unverify actions for one operator, with
// confirmation dialogs. Approving flips the backend isVerified flag
// (the operator can publish batches immediately); rejecting stores a
// required reason; unverifying a verified operator returns them to
// the pending pool without changing their role, batches, or orders.
// onDone(message) lets the parent show a success banner and refresh
// its data — the UI only updates after the backend confirms success.
export function OperatorVerificationActions({
  operator,
  onDone,
}: {
  operator: AdminUser
  onDone: (message: string) => void
}) {
  const router = useRouter()
  const toast = useToast()
  const [dialog, setDialog] = useState<DialogMode | null>(null)
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState("")
  const [actionError, setActionError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const status =
    operator.verificationStatus ??
    (operator.isVerified ? "verified" : "pending")

  async function submitVerification() {
    if (dialog === "reject") {
      if (!reason.trim()) {
        setReasonError("Please enter a rejection reason.")
        toast.warning("Please enter a rejection reason.")
        return
      }
      if (reason.trim().length > 500) {
        setReasonError("Rejection reason is too long (max 500 characters).")
        toast.warning("Rejection reason is too long (max 500 characters).")
        return
      }
    }

    setIsSubmitting(true)
    setActionError("")
    try {
      const { data: updated } = await adminFetch<AdminUser>(
        `/api/admin/operators/${operator._id}/verification`,
        {
          method: "PATCH",
          body:
            dialog === "reject"
              ? { status: "rejected", reason: reason.trim() }
              : dialog === "unverify"
                ? { status: "unverified" }
                : { status: "approved" },
        }
      )
      setDialog(null)
      setReason("")
      const successText =
        dialog === "reject"
          ? `Operator "${updated.name ?? operator.name ?? "Operator"}" rejected. They cannot publish harvests.`
          : dialog === "unverify"
            ? `Operator "${updated.name ?? operator.name ?? "Operator"}" unverified. They can no longer publish or manage harvest batches until an admin verifies them again — their existing batches and orders were not changed.`
            : `Operator "${updated.name ?? operator.name ?? "Operator"}" approved. They can now publish harvests.`
      toast.success(successText)
      onDone(successText)
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        router.replace("/login?callbackURL=/dashboard/admin/operators")
        return
      }
      const message =
        error instanceof AdminApiError
          ? error.message
          : "Something went wrong. Please try again."
      setActionError(message)
      toast.error(message)
      setDialog(null)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      {status === "verified" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
            <BadgeCheck size={17} />
            Verified operator
          </span>
          <button
            type="button"
            onClick={() => {
              setActionError("")
              setDialog("unverify")
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            <Ban size={15} />
            Unverify
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setActionError("")
            setDialog("approve")
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25324A] px-3.5 text-sm font-semibold text-white transition hover:bg-[#B65F45]"
        >
          <BadgeCheck size={16} />
          Approve
        </button>
        {status === "pending" && (
          <button
            type="button"
            onClick={() => {
              setActionError("")
              setReasonError("")
              setDialog("reject")
            }}
            className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            Reject
          </button>
        )}
        </div>
      )}

      {actionError && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {actionError}
        </p>
      )}

      {dialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#25324A]/60 p-4"
          onClick={() => {
            if (!isSubmitting) setDialog(null)
          }}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="verification-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="verification-dialog-title"
                className="text-lg font-bold text-[#25324A]"
              >
                {dialog === "approve"
                  ? "Approve this operator?"
                  : dialog === "unverify"
                    ? "Unverify this operator?"
                    : "Reject this operator?"}
              </h2>
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={isSubmitting}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-[#6b675c] transition hover:bg-[#F4F1EA] hover:text-[#25324A] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            {dialog === "approve" ? (
              <p className="mt-3 leading-6 text-[#6b675c]">
                <span className="font-semibold text-[#25324A]">
                  {operator.name ?? "This operator"}
                </span>{" "}
                will be marked as verified and will immediately be able to
                publish harvest batches on KrishiHaat.
              </p>
            ) : dialog === "unverify" ? (
              <p className="mt-3 leading-6 text-[#6b675c]">
                <span className="font-semibold text-[#25324A]">
                  {operator.name ?? "This operator"}
                </span>{" "}
                will be marked as unverified and will no longer be able to
                publish or manage harvest batches until an admin verifies
                them again. Their account role stays Operator, and their
                existing batches, orders, and payments will not be deleted
                or changed.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                <p className="leading-6 text-[#6b675c]">
                  <span className="font-semibold text-[#25324A]">
                    {operator.name ?? "This operator"}
                  </span>{" "}
                  will stay blocked from publishing harvests. They will not be
                  notified automatically — the reason is saved for admin
                  records.
                </p>
                <label
                  htmlFor="rejection-reason"
                  className="block text-sm font-semibold text-[#25324A]"
                >
                  Rejection reason <span className="text-[#B65F45]">*</span>
                </label>
                <textarea
                  id="rejection-reason"
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value)
                    setReasonError("")
                  }}
                  placeholder="e.g. Farm documents could not be verified"
                  rows={3}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(reasonError)}
                  aria-describedby={reasonError ? "reason-error" : undefined}
                  className={`w-full resize-none rounded-lg border bg-white px-4 py-3 text-sm text-[#25324A] transition outline-none placeholder:text-[#9a9584] focus:ring-2 disabled:opacity-60 ${
                    reasonError
                      ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                      : "border-[#d8d2c4] focus:border-[#B65F45] focus:ring-[#B65F45]/25"
                  }`}
                />
                {reasonError && (
                  <p
                    id="reason-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {reasonError}
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={isSubmitting}
                className="h-11 rounded-lg border border-[#d8d2c4] px-4 font-semibold text-[#25324A] transition hover:bg-[#F4F1EA] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitVerification}
                disabled={isSubmitting}
                className={`inline-flex h-11 items-center gap-2 rounded-lg px-4 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  dialog === "reject" || dialog === "unverify"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#25324A] hover:bg-[#B65F45]"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : dialog === "reject" ? (
                  "Reject Operator"
                ) : dialog === "unverify" ? (
                  "Unverify Operator"
                ) : (
                  "Approve Operator"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
