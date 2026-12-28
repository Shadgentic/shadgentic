// The Feedback page's form and how a message is sent: validated on the server, then emailed through
// Resend's HTTP API. Anonymous by design: the email holds only the rating, the topic, the text and the date.

export const RATINGS = ["Love it", "Good", "Meh", "Frustrated"] as const
export const TOPICS = ["Figma library", "Components", "AI Elements", "Variables & themes", "Website", "Something else"] as const
export const MAX_TEXT = 5000
/** The hidden field only bots fill in. */
export const HONEYPOT = "website"

export type Rating = (typeof RATINGS)[number]
export type Topic = (typeof TOPICS)[number]
export interface Feedback {
  rating: Rating
  topic: Topic
  text: string
}

export type Parsed = { ok: true; feedback: Feedback } | { ok: true; bot: true } | { ok: false; error: string }

const ALLOWED = new Set(["rating", "topic", "text", HONEYPOT])
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v)

/** Checks a submitted body: only the known fields, the rating and topic from their lists, the text 1–5000 characters once trimmed. */
export function parseFeedback(body: unknown): Parsed {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, error: "Invalid request." }
  const b = body as Record<string, unknown>
  if (Object.keys(b).some((k) => !ALLOWED.has(k))) return { ok: false, error: "Unknown field." }
  if (b[HONEYPOT] !== undefined && b[HONEYPOT] !== "") return { ok: true, bot: true }
  if (!isOneOf(RATINGS, b.rating)) return { ok: false, error: "Choose how Shadgentic is working for you." }
  if (!isOneOf(TOPICS, b.topic)) return { ok: false, error: "Choose what it is about." }
  const text = typeof b.text === "string" ? b.text.trim() : ""
  if (!text) return { ok: false, error: "Write your feedback." }
  if (text.length > MAX_TEXT) return { ok: false, error: `Keep it under ${MAX_TEXT} characters.` }
  return { ok: true, feedback: { rating: b.rating, topic: b.topic, text } }
}

export const DEFAULT_TO = "hello@shadgentic.com"
export const DEFAULT_FROM = "Shadgentic feedback <feedback@shadgentic.com>"

/** The Resend email: nothing but the rating, the topic, the text and the date. */
export function feedbackEmail(f: Feedback, date: Date, env: { FEEDBACK_TO?: string; FEEDBACK_FROM?: string }) {
  const day = date.toISOString().slice(0, 10)
  return {
    from: env.FEEDBACK_FROM || DEFAULT_FROM,
    to: [env.FEEDBACK_TO || DEFAULT_TO],
    subject: `Feedback: ${f.rating} · ${f.topic}`,
    text: `Rating: ${f.rating}\nTopic: ${f.topic}\nDate: ${day}\n\n${f.text}\n`,
  }
}

export type SendResult = { ok: true } | { ok: false; status: number; error: string }
export const SEND_FAILED = "Couldn’t send right now. Please try again in a few minutes."

/** Sends one message through Resend. Fails plainly when the key is missing or Resend refuses. */
export async function sendFeedback(f: Feedback, env: Record<string, string | undefined> = process.env, now = new Date()): Promise<SendResult> {
  const key = env.RESEND_API_KEY
  if (!key) return { ok: false, status: 503, error: SEND_FAILED }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(feedbackEmail(f, now, env)),
    })
    return res.ok ? { ok: true } : { ok: false, status: 502, error: SEND_FAILED }
  } catch {
    return { ok: false, status: 502, error: SEND_FAILED }
  }
}
