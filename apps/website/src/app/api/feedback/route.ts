// Sends a Feedback page message by email (src/lib/feedback.ts). Reads only the JSON body: never the
// IP address, user agent, cookies or any other header, so nothing identifies the sender.

import { parseFeedback, SEND_FAILED, sendFeedback } from "@/lib/feedback"

// shortcut: one limit per server instance for everyone (anonymous, so there is no per-sender key), and
// instances don't share it; move to a shared store (Vercel KV, Upstash) if spam gets through.
const LIMIT = 20
const WINDOW_MS = 60_000
let windowStart = 0
let count = 0
function overLimit(now: number) {
  if (now - windowStart > WINDOW_MS) {
    windowStart = now
    count = 0
  }
  return ++count > LIMIT
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 })
  }
  const parsed = parseFeedback(body)
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 })
  // A filled honeypot is a bot: answer like a success so it learns nothing, and send nothing.
  if ("bot" in parsed) return Response.json({ ok: true })
  if (overLimit(Date.now())) return Response.json({ error: SEND_FAILED }, { status: 429 })
  const sent = await sendFeedback(parsed.feedback)
  return sent.ok ? Response.json({ ok: true }) : Response.json({ error: sent.error }, { status: sent.status })
}
