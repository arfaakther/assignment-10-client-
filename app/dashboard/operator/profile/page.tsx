import { ProfilePageContent } from "@/components/dashboard/ProfilePageContent"

// Operator profile — lives under the operator dashboard layout, which
// handles the sidebar/topbar and the login/role guard. Verification
// status is shown read-only from the session (isVerified).
export default function OperatorProfilePage() {
  return <ProfilePageContent />
}
