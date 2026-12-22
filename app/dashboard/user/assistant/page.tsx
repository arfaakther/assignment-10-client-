import { AiAssistantChat } from "@/components/dashboard/AiAssistantChat"

// Buyer AI Harvest Assistant — lives under the buyer dashboard layout,
// which handles the sidebar/topbar and the login/role guard.
export default function BuyerAssistantPage() {
  return <AiAssistantChat variant="buyer" />
}
