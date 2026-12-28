"use client"

import { CheckIcon, FrownIcon, LaughIcon, MehIcon, SendHorizontalIcon, ShieldCheckIcon, SmileIcon } from "lucide-react"
import { type FormEvent, useState } from "react"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { HONEYPOT, MAX_TEXT, parseFeedback, RATINGS, SEND_FAILED, TOPICS } from "@/lib/feedback"

// Measurements follow the Feedback redesign frames of the Shadgentic Website Figma file.

const RATING_ICONS = { "Love it": LaughIcon, Good: SmileIcon, Meh: MehIcon, Frustrated: FrownIcon }
const card = "w-full max-w-180 rounded-2xl border bg-background"

export function FeedbackForm() {
  const [rating, setRating] = useState<string[]>([])
  const [topic, setTopic] = useState<string[]>([])
  const [text, setText] = useState("")
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState("")

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const body = { rating: rating[0], topic: topic[0], text, [HONEYPOT]: String(new FormData(e.currentTarget).get(HONEYPOT) ?? "") }
    const checked = parseFeedback(body)
    if (!checked.ok) return setError(checked.error)
    setError("")
    setStatus("sending")
    try {
      const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? SEND_FAILED)
      setStatus("sent")
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : SEND_FAILED)
      setStatus("idle")
    }
  }

  if (status === "sent")
    return (
      <div role="status" className={`${card} flex flex-col items-center gap-4 px-5 py-12 text-center md:px-8 md:py-16`}>
        <span className="flex size-12 items-center justify-center rounded-full bg-muted">
          <CheckIcon className="size-5" />
        </span>
        <h2 className="text-xl font-semibold tracking-tight">Thanks, message sent.</h2>
        <p className="max-w-105 text-sm text-muted-foreground">We read every message. Nothing in it ties it back to you.</p>
        <Button
          variant="outline"
          onClick={() => {
            setRating([])
            setTopic([])
            setText("")
            setStatus("idle")
          }}
        >
          Send another
        </Button>
      </div>
    )

  return (
    <form onSubmit={submit} noValidate className={`${card} flex flex-col gap-8 px-5 py-6 md:p-8`}>
      <Field className="gap-3">
        <FieldTitle id="feedback-rating" className="leading-none">How is Shadgentic working for you?</FieldTitle>
        <ToggleGroup aria-labelledby="feedback-rating" variant="outline" value={rating} onValueChange={setRating} className="w-full flex-wrap">
          {RATINGS.map((r) => {
            const Icon = RATING_ICONS[r]
            return (
              <ToggleGroupItem key={r} value={r} className="md:flex-1">
                <Icon data-icon="inline-start" />
                {r}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </Field>

      <Field className="gap-3">
        <FieldTitle id="feedback-topic" className="leading-none">What is it about?</FieldTitle>
        <ToggleGroup aria-labelledby="feedback-topic" variant="outline" size="sm" value={topic} onValueChange={setTopic} className="w-full flex-wrap">
          {TOPICS.map((t) => (
            <ToggleGroupItem key={t} value={t}>
              {t}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>

      <Field className="gap-3">
        <FieldLabel htmlFor="feedback-text" className="leading-none">Your feedback</FieldLabel>
        <Textarea
          id="feedback-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_TEXT}
          placeholder="What worked, what didn’t, what’s missing…"
          className="min-h-32"
        />
        <FieldDescription>Please leave out personal details. Messages are stored without any identifying data.</FieldDescription>
      </Field>

      {/* The honeypot: hidden from people and assistive technology, filled in only by bots. */}
      <div aria-hidden className="sr-only">
        <label>
          Website
          <input name={HONEYPOT} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <Separator />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheckIcon className="size-4 text-foreground" />
          Anonymous by design
        </p>
        <Button type="submit" disabled={status === "sending"} className="w-full md:w-auto">
          {status === "sending" ? "Sending…" : "Send feedback"}
          <SendHorizontalIcon data-icon="inline-end" />
        </Button>
      </div>
      {error && (
        <p role="alert" className="-mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
