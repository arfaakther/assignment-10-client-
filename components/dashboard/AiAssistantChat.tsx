"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  Bot,
  Check,
  Send,
  Sprout,
  Sparkles,
  Trash2,
} from "lucide-react"

import {
  AiApiError,
  MAX_MESSAGE_LENGTH,
  sendAiMessage,
  type AiHistoryEntry,
} from "@/lib/ai-api"

interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

const roleConfig = {
  buyer: {
    subtitle: "Ask about available harvests, prices and quantities",
    welcome:
      "Hello! I'm the KrishiHaat Harvest Assistant. I can help you discover available harvests, compare prices, and plan your pre-orders. What are you looking for today?",
    suggestions: [
      "What harvest batches are currently available?",
      "Find affordable mango batches.",
      "How much would 10 kg cost?",
      "Which batches are available in my district?",
    ],
  },
  operator: {
    subtitle: "Get help writing, pricing and preparing your harvests",
    welcome:
      "Hello! I'm the KrishiHaat Harvest Assistant. I can help you write harvest batch descriptions, think through pricing, prepare for harvest, and attract more pre-orders. What would you like help with?",
    suggestions: [
      "Help me write a harvest batch description.",
      "How can I price my upcoming harvest?",
      "Give me a harvest preparation checklist.",
      "How can I attract more pre-orders?",
    ],
  },
} as const

export type AssistantVariant = keyof typeof roleConfig

function friendlyErrorMessage(error: unknown): string {
  if (error instanceof AiApiError) {
    switch (error.status) {
      case 401:
        return "Your session has expired. Please log in again."
      case 403:
        return "This assistant is available to buyers and verified operators. If you're an operator, please ask an admin to verify your account."
      case 503:
        return "The AI assistant isn't available right now. Please browse harvests in the meantime — we'll be back soon."
      case 502:
        return "The AI assistant is temporarily unavailable. Please try again in a moment."
      case 400:
        return error.message || "Please check your message and try again."
      default:
        return "The AI assistant is temporarily unavailable. Please try again."
    }
  }
  return "The AI assistant is temporarily unavailable. Please try again."
}

// ---------------------------------------------------------------------------
// Safe Markdown rendering for assistant messages (no library installed, so
// this small parser builds React elements directly — never innerHTML).
// It understands headings, bold/italic, code, links, bullet/numbered lists
// and checklists. Gemini replies sometimes arrive with backslash-escaped
// Markdown (\###, \*\*...\*\*, \* [ ]), so a backslash before Markdown
// punctuation is treated as escaping that punctuation, not literal text.
// ---------------------------------------------------------------------------

function renderInlineMarkdown(
  text: string,
  keyPrefix: string
): React.ReactNode[] {
  const pattern =
    /(\*\*\*([\s\S]+?)\*\*\*)|(\*\*([\s\S]+?)\*\*)|(__([^_]+)__)|(\*([^*\n]+)\*)|(_([^_\s][^_]*?[^_\s])_)|(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g

  const nodes: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let tokenIndex = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const key = `${keyPrefix}-${tokenIndex++}`
    if (match[2]) {
      // ***bold italic***
      nodes.push(
        <strong key={key}>
          <em>{renderInlineMarkdown(match[2], `${key}-b`)}</em>
        </strong>
      )
    } else if (match[4]) {
      nodes.push(
        <strong key={key}>{renderInlineMarkdown(match[4], `${key}-b`)}</strong>
      )
    } else if (match[6]) {
      nodes.push(
        <strong key={key}>{renderInlineMarkdown(match[6], `${key}-b`)}</strong>
      )
    } else if (match[8]) {
      nodes.push(
        <em key={key}>{renderInlineMarkdown(match[8], `${key}-i`)}</em>
      )
    } else if (match[10]) {
      nodes.push(
        <em key={key}>{renderInlineMarkdown(match[10], `${key}-i`)}</em>
      )
    } else if (match[12]) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-[#25324A]/10 px-1 py-0.5 font-mono text-[0.85em]"
        >
          {match[12]}
        </code>
      )
    } else if (match[13]) {
      nodes.push(
        <a
          key={key}
          href={match[15]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#B65F45] underline underline-offset-2"
        >
          {renderInlineMarkdown(match[14], `${key}-a`)}
        </a>
      )
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

function AiMessageContent({ content }: { content: string }) {
  // Unescape Markdown punctuation the model sometimes over-escapes,
  // then render block-by-block (headings, lists, checklists, paragraphs).
  const normalized = content.replace(/\\([#*`_[\]()>+\-.])/g, "$1")
  const lines = normalized.split("\n")

  const blocks: React.ReactNode[] = []
  let paragraphLines: string[] = []

  function flushParagraph() {
    if (paragraphLines.length === 0) return
    const key = `p-${blocks.length}`
    blocks.push(
      <p key={key} className="leading-6">
        {paragraphLines.map((line, lineIndex) => (
          <span key={`${key}-${lineIndex}`}>
            {lineIndex > 0 && <br />}
            {renderInlineMarkdown(line, `${key}-${lineIndex}`)}
          </span>
        ))}
      </p>
    )
    paragraphLines = []
  }

  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()

    if (!trimmed) {
      flushParagraph()
      index += 1
      continue
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      const level = heading[1].length
      const headingClass =
        level === 1
          ? "text-lg font-bold"
          : level === 2
            ? "text-base font-bold"
            : "text-sm font-bold"
      const key = `h-${blocks.length}`
      const headingContent = renderInlineMarkdown(heading[2], key)
      blocks.push(
        level === 1 ? (
          <h1 key={key} className={headingClass}>
            {headingContent}
          </h1>
        ) : level === 2 ? (
          <h2 key={key} className={headingClass}>
            {headingContent}
          </h2>
        ) : (
          <h3 key={key} className={headingClass}>
            {headingContent}
          </h3>
        )
      )
      index += 1
      continue
    }

    const checklist = trimmed.match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/)
    if (checklist) {
      flushParagraph()
      const items: { checked: boolean; text: string }[] = []
      while (index < lines.length) {
        const item = lines[index].trim().match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/)
        if (!item) break
        items.push({ checked: item[1].toLowerCase() === "x", text: item[2] })
        index += 1
      }
      blocks.push(
        <ul key={`check-${blocks.length}`} className="space-y-1.5">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  item.checked
                    ? "border-[#25324A] bg-[#25324A] text-white"
                    : "border-[#B65F45] bg-white"
                }`}
              >
                {item.checked && <Check size={11} strokeWidth={3.5} />}
              </span>
              <span
                className={
                  item.checked ? "text-[#6b675c] line-through" : undefined
                }
              >
                {renderInlineMarkdown(
                  item.text,
                  `check-${blocks.length}-${itemIndex}`
                )}
              </span>
            </li>
          ))}
        </ul>
      )
      continue
    }

    const isBullet = /^[-*+]\s+/.test(trimmed)
    const isNumbered = /^\d+[.)]\s+/.test(trimmed)
    if (isBullet || isNumbered) {
      flushParagraph()
      const items: string[] = []
      while (index < lines.length) {
        const current = lines[index].trim()
        const itemText = isBullet
          ? current.match(/^[-*+]\s+(.*)$/)?.[1]
          : current.match(/^\d+[.)]\s+(.*)$/)?.[1]
        if (!itemText) break
        items.push(itemText)
        index += 1
      }
      const listKey = `list-${blocks.length}`
      const listItems = items.map((item, itemIndex) => (
        <li key={itemIndex} className="leading-6">
          {renderInlineMarkdown(item, `${listKey}-${itemIndex}`)}
        </li>
      ))
      blocks.push(
        isBullet ? (
          <ul key={listKey} className="list-disc space-y-1 pl-5">
            {listItems}
          </ul>
        ) : (
          <ol key={listKey} className="list-decimal space-y-1 pl-5">
            {listItems}
          </ol>
        )
      )
      continue
    }

    paragraphLines.push(line)
    index += 1
  }
  flushParagraph()

  return <div className="space-y-2.5">{blocks}</div>
}

function TypingBubble() {
  return (
    <div className="flex items-start gap-2.5" aria-label="Assistant is typing">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25324A] text-[#E7A75B]">
        <Bot size={17} />
      </span>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[#e8e2d8] bg-white px-4 py-3 shadow-sm">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="h-2 w-2 animate-bounce rounded-full bg-[#B65F45]"
            style={{ animationDelay: `${index * 150}ms` }}
          />
        ))}
      </div>
    </div>
  )
}

export function AiAssistantChat({ variant }: { variant: AssistantVariant }) {
  const router = useRouter()
  const pathname = usePathname()
  const config = roleConfig[variant]

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: config.welcome },
  ])
  const [input, setInput] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [isConfirmingClear, setIsConfirmingClear] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Keep the latest message in view as the conversation grows.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isSending])

  const hasUserMessaged = messages.some((message) => message.role === "user")
  const canSend = input.trim().length > 0 && !isSending

  async function sendMessage(text: string) {
    const message = text.trim()
    if (!message || isSending) return

    const userMessage: ChatMessage = { role: "user", content: message }
    // History sent to the backend = conversation so far (capped there
    // at 10 entries; the newest message travels in `message`).
    const history: AiHistoryEntry[] = messages.map((entry) => ({
      role: entry.role,
      content: entry.content,
    }))

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setErrorMessage("")
    setIsConfirmingClear(false)
    setIsSending(true)

    try {
      const reply = await sendAiMessage(message, history)
      setMessages((prev) => [...prev, { role: "assistant", content: reply }])
    } catch (error) {
      if (error instanceof AiApiError && error.status === 401) {
        const callback = pathname ?? "/dashboard/user/assistant"
        router.replace(`/login?callbackURL=${encodeURIComponent(callback)}`)
        return
      }
      setErrorMessage(friendlyErrorMessage(error))
    } finally {
      setIsSending(false)
      textareaRef.current?.focus()
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(input)
  }

  function handleClearConfirmed() {
    setMessages([{ role: "assistant", content: config.welcome }])
    setErrorMessage("")
    setIsConfirmingClear(false)
    setInput("")
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[#25324A] sm:text-3xl">
          <Sparkles size={28} className="text-[#B65F45]" />
          AI Harvest Assistant
        </h1>
        <p className="mt-2 max-w-2xl leading-6 text-[#6b675c]">
          {config.subtitle}. Answers use live KrishiHaat batch data — the
          assistant can&apos;t place orders or take payments for you.
        </p>
      </div>

      {/* Chat card */}
      <section
        aria-label="AI harvest assistant chat"
        className="flex h-[calc(100dvh-220px)] min-h-[430px] flex-col overflow-hidden rounded-3xl border border-[#e8e2d8] bg-[#F4F1EA] shadow-sm"
      >
        {/* Chat header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e8e2d8] bg-white px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25324A] text-[#E7A75B]">
              <Bot size={21} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-[#25324A]">
                KrishiHaat Assistant
              </p>
              <p className="truncate text-xs text-[#6b675c]">
                {variant === "buyer" ? "Buyer assistant" : "Operator assistant"}{" "}
                · Powered by Gemini
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsConfirmingClear(true)}
            disabled={isSending || messages.length <= 1}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8d2c4] bg-white px-3 text-sm font-semibold text-[#25324A] transition hover:bg-[#F4F1EA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={15} />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
          {messages.map((message, index) =>
            message.role === "user" ? (
              <div key={index} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#25324A] px-4 py-3 text-sm leading-6 whitespace-pre-line text-white shadow-sm sm:max-w-[75%]">
                  {message.content}
                </div>
              </div>
            ) : (
              <div key={index} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25324A] text-[#E7A75B]">
                  <Bot size={17} />
                </span>
                <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-[#e8e2d8] bg-white px-4 py-3 text-sm text-[#25324A] shadow-sm sm:max-w-[75%]">
                  <AiMessageContent content={message.content} />
                </div>
              </div>
            )
          )}

          {isSending && <TypingBubble />}
          <div ref={messagesEndRef} />
        </div>

        {/* Clear confirmation */}
        {isConfirmingClear && (
          <div
            className="border-t border-amber-200 bg-amber-50 px-4 py-3 sm:px-5"
            role="alert"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
                <AlertCircle size={16} className="shrink-0" />
                Clear this conversation?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmingClear(false)}
                  disabled={isSending}
                  className="h-9 rounded-lg border border-amber-300 bg-white px-3.5 text-sm font-semibold text-[#25324A] transition hover:bg-amber-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearConfirmed}
                  disabled={isSending}
                  className="h-9 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  Yes, clear
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        {errorMessage && (
          <p
            className="flex items-start gap-2 border-t border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:px-5"
            role="alert"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {errorMessage}
          </p>
        )}

        {/* Suggested questions (before the first user message) */}
        {!hasUserMessaged && (
          <div className="border-t border-[#e8e2d8] bg-white px-4 pt-4 sm:px-5">
            <p className="text-xs font-semibold tracking-wide text-[#6b675c] uppercase">
              Try asking
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {config.suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(suggestion)}
                  className="rounded-full border border-[#d8d2c4] bg-[#F4F1EA] px-3.5 py-2 text-sm font-medium text-[#25324A] transition hover:border-[#B65F45] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#e8e2d8] bg-white px-4 py-4 sm:px-5"
        >
          <div className="relative">
            <label htmlFor="assistant-message" className="sr-only">
              Message the AI Harvest Assistant
            </label>
            <textarea
              id="assistant-message"
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault()
                  void sendMessage(input)
                }
              }}
              placeholder={
                variant === "buyer"
                  ? "Ask about available harvests, prices, districts..."
                  : "Ask for help with your harvests..."
              }
              rows={2}
              maxLength={MAX_MESSAGE_LENGTH}
              disabled={isSending}
              className="w-full resize-none rounded-xl border border-[#d8d2c4] bg-[#F4F1EA] py-3 pr-14 pl-4 text-sm text-[#25324A] transition outline-none placeholder:text-[#9a9584] focus:border-[#B65F45] focus:bg-white focus:ring-2 focus:ring-[#B65F45]/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className="absolute right-2.5 bottom-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#25324A] text-white transition hover:bg-[#B65F45] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send size={17} />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b675c]">
            <p>Enter to send · Shift+Enter for a new line</p>
            <p className="flex items-center gap-3">
              <span>
                {input.length}/{MAX_MESSAGE_LENGTH}
              </span>
              <Link
                href="/batches"
                className="inline-flex items-center gap-1 font-semibold text-[#B65F45] underline-offset-4 hover:underline"
              >
                <Sprout size={12} />
                Browse harvests
              </Link>
            </p>
          </div>
        </form>
      </section>
    </div>
  )
}
