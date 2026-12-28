import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import FeedbackPage from "@/app/feedback/page"
import { POST } from "@/app/api/feedback/route"
import { DEFAULT_FROM, DEFAULT_TO, parseFeedback, RATINGS, SEND_FAILED, sendFeedback, TOPICS } from "@/lib/feedback"

const valid = { rating: "Good", topic: "Components", text: "  The Button docs are great.  ", website: "" }
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/feedback", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }))
const mockResend = (ok = true) => {
  const fetch = vi.fn(async () => new Response("{}", { status: ok ? 200 : 500 }))
  vi.stubGlobal("fetch", fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("feedback validation", () => {
  it("accepts every rating and topic and trims the text", () => {
    for (const rating of RATINGS) for (const topic of TOPICS) expect(parseFeedback({ rating, topic, text: " hi " })).toEqual({ ok: true, feedback: { rating, topic, text: "hi" } })
  })

  it("rejects values outside the lists, empty or long text, other fields and non-objects", () => {
    for (const body of [
      { ...valid, rating: "Great" },
      { ...valid, topic: "Pricing" },
      { ...valid, text: "   " },
      { ...valid, text: "x".repeat(5001) },
      { ...valid, text: 42 },
      { ...valid, email: "a@b.c" },
      null,
      [],
      "text",
    ])
      expect(parseFeedback(body).ok).toBe(false)
    expect(parseFeedback({ ...valid, text: "x".repeat(5000) }).ok).toBe(true)
  })

  it("marks a filled honeypot as a bot", () => {
    expect(parseFeedback({ ...valid, website: "spam.example" })).toEqual({ ok: true, bot: true })
  })
})

describe("feedback email", () => {
  it("sends only the rating, topic, text and date through Resend", async () => {
    const fetch = mockResend()
    const result = await sendFeedback({ rating: "Meh", topic: "Website", text: "Dark mode flickers." }, { RESEND_API_KEY: "re_test" }, new Date("2026-12-17T10:30:00Z"))
    expect(result).toEqual({ ok: true })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.resend.com/emails")
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test")
    const payload = JSON.parse(init.body as string)
    expect(payload).toEqual({
      from: DEFAULT_FROM,
      to: [DEFAULT_TO],
      subject: "Feedback: Meh · Website",
      text: "Rating: Meh\nTopic: Website\nDate: 2026-12-17\n\nDark mode flickers.\n",
    })
  })

  it("uses FEEDBACK_TO and FEEDBACK_FROM", async () => {
    const fetch = mockResend()
    await sendFeedback({ rating: "Good", topic: "Website", text: "x" }, { RESEND_API_KEY: "k", FEEDBACK_TO: "me@example.com", FEEDBACK_FROM: "F <f@example.com>" })
    const payload = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(payload.to).toEqual(["me@example.com"])
    expect(payload.from).toBe("F <f@example.com>")
  })

  it("puts no identifying data in the email, whatever the request carries", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test")
    const fetch = mockResend()
    const res = await post(valid, { "x-forwarded-for": "203.0.113.7", "user-agent": "SecretBrowser/1.0", cookie: "session=abc123" })
    expect(res.status).toBe(200)
    const sent = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string
    for (const leak of ["203.0.113.7", "SecretBrowser", "abc123", "reply_to", "headers"]) expect(sent).not.toContain(leak)
    expect(Object.keys(JSON.parse(sent)).sort()).toEqual(["from", "subject", "text", "to"])
  })
})

describe("feedback route", () => {
  it("fails plainly when RESEND_API_KEY is missing, without calling Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "")
    const fetch = mockResend()
    const res = await post(valid)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: SEND_FAILED })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("fails plainly when Resend refuses or is unreachable", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test")
    mockResend(false)
    expect((await post(valid)).status).toBe(502)
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))))
    const res = await post(valid)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: SEND_FAILED })
  })

  it("rejects invalid bodies and drops bot messages without sending", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test")
    const fetch = mockResend()
    expect((await post("not json")).status).toBe(400)
    expect((await post({ ...valid, rating: "Great" })).status).toBe(400)
    expect((await post({ ...valid, website: "bot" })).status).toBe(200)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe("feedback page", () => {
  it("renders the form with every rating and topic", () => {
    const html = renderToStaticMarkup(<FeedbackPage />)
    for (const text of ["Tell us what you really think.", "Anonymous feedback", "How is Shadgentic working for you?", "What is it about?", "Your feedback", "Send feedback", "Anonymous by design", "Truly anonymous", ...RATINGS, ...TOPICS.map((t) => t.replace("&", "&amp;"))])
      expect(html).toContain(text)
    expect(html).toContain('href="/feedback"')
  })
})
