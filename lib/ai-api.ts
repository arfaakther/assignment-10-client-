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

// Conversation history is capped at the backend's allowed 10 entries.
export const MAX_HISTORY_ENTRIES = 10
export const MAX_MESSAGE_LENGTH = 2000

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
        // Backend accepts at most 10 history entries.
        history: history.slice(-MAX_HISTORY_ENTRIES),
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
