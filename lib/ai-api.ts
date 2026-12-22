import { getAuthToken } from "./auth-client"

// Client for the backend Gemini Harvest Assistant
// (POST /api/ai/chat). The backend requires a Better Auth JWT
// (Bearer token) from a buyer or a verified operator — minted from
// the session cookie by the existing getAuthToken() helper. The
// Gemini API key never leaves the backend: the frontend only ever
// talks to our own Express endpoint.

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// Conversation history is capped at the backend's allowed 10 entries,
// and each entry's content at 1000 characters (backend validation).
export const MAX_HISTORY_ENTRIES = 10
export const MAX_HISTORY_CONTENT_LENGTH = 1000
export const MAX_MESSAGE_LENGTH = 2000

// Safely shorten one history entry for the API copy only (the visible
// chat message is never changed). Keeps the beginning and the end of
// long messages so context is preserved better than a hard cut, and
// the result is always within the backend's 1000-character limit.
function truncateHistoryContent(content: string): string {
  if (content.length <= MAX_HISTORY_CONTENT_LENGTH) return content
  const marker = "\n[... earlier part omitted for length ...]\n"
  const tailBudget = Math.floor(
    (MAX_HISTORY_CONTENT_LENGTH - marker.length) / 2
  )
  const headBudget = MAX_HISTORY_CONTENT_LENGTH - marker.length - tailBudget
  return content.slice(0, headBudget) + marker + content.slice(-tailBudget)
}

export interface AiHistoryEntry {
  role: "user" | "assistant"
  content: string
}

export class AiApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "AiApiError"
    this.status = status
  }
}

interface AiChatResponse {
  reply: string
  role?: string
}

// Send one chat turn. Returns the assistant's reply text.
// Throws AiApiError with the HTTP status (401/403/502/503/0 network)
// so the UI can show the right friendly message per failure kind.
export async function sendAiMessage(
  message: string,
  history: AiHistoryEntry[]
): Promise<string> {
  const { data: tokenData, error: tokenError } = await getAuthToken()
  if (tokenError || !tokenData?.token) {
    throw new AiApiError(401, "Your session has expired. Please log in again.")
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenData.token}`,
      },
      body: JSON.stringify({
        message,
        // Backend accepts at most 10 history entries, each with at
        // most 1000 characters of content (and no empty entries).
        // Only this API copy is truncated/filtered — the messages
        // shown in the chat UI are preserved in full.
        history: history
          .filter((entry) => entry.content.trim().length > 0)
          .slice(-MAX_HISTORY_ENTRIES)
          .map((entry) => ({
            role: entry.role,
            content: truncateHistoryContent(entry.content),
          })),
      }),
    })
  } catch {
    throw new AiApiError(
      0,
      "We couldn't connect to the AI assistant. Please check your connection and try again."
    )
  }

  const json = (await response.json().catch(() => null)) as {
    success?: boolean
    message?: string
    data?: AiChatResponse
  } | null

  if (!response.ok || !json || json.success !== true) {
    throw new AiApiError(
      response.status,
      typeof json?.message === "string" && json.message.trim()
        ? json.message
        : "The AI assistant is temporarily unavailable. Please try again."
    )
  }

  const reply = json.data?.reply?.trim()
  if (!reply) {
    throw new AiApiError(
      502,
      "The AI assistant returned an empty response. Please try again."
    )
  }
  return reply
}
