import { AiAssistantChat } from "@/components/dashboard/AiAssistantChat"

// Operator AI Harvest Assistant — lives under the operator dashboard
// layout, which handles the sidebar/topbar and the login/role guard.
// (The backend additionally requires a *verified* operator; unverified
// operators see the assistant's friendly 403 message when sending.)
export default function OperatorAssistantPage() {
  return <AiAssistantChat variant="operator" />
}
