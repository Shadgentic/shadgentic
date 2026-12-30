// `shadgentic status`: your requests in Studio and where each one is: waiting for review, approved,
// merged, rejected (with the reviewer's message) or out of date. `propose` and `check` also say, once,
// when a request of yours was rejected since.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { studioFor } from "./propose.ts"

/** A request as Studio lists it (GET /api/proposals). */
export interface RequestItem {
  id: string
  url: string
  title: string
  /** The tokens it changes, in words: "line height 5xl". */
  tokens: string
  from: "figma" | "code"
  sentBy?: string
  sentAt: string
  state: string
  approved?: { by: string; at: string }
  rejected?: { by: string; at: string; reason?: string }
  outdated?: { at: string; reason?: string }
  merged?: string
}

/** Your latest requests (`all`: everyone's), newest first. */
export async function listRequests(code: string, all = false, signal?: AbortSignal): Promise<{ ok: true; designSystem?: string; requests: RequestItem[] } | { ok: false; reason: string }> {
  const studio = studioFor(code)
  let res: Response
  try {
    res = await fetch(`${studio}/api/proposals${all ? "?all=1" : ""}`, { headers: { authorization: `Bearer ${code}` }, ...(signal ? { signal } : {}) })
  } catch {
    return { ok: false, reason: `Can't reach Studio at ${studio}.` }
  }
  const body = (await res.json().catch(() => ({}))) as { requests?: RequestItem[]; designSystem?: string | null; error?: string }
  if (res.status === 401) return { ok: false, reason: `${body.error ?? "Studio didn't accept your sign-in."} Run \`shadgentic login\` to sign in again.` }
  // A Studio from before 2026-12-31 only answers for one request.
  if (!res.ok || !Array.isArray(body.requests)) return { ok: false, reason: body.error === "not a request id" ? "This Studio can't list requests yet." : (body.error ?? `Studio answered ${res.status}.`) }
  return { ok: true, ...(body.designSystem ? { designSystem: body.designSystem } : {}), requests: body.requests }
}

/** "Dec 30, 2026", in this computer's time zone. */
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

const quoted = (s: string) => `“${s}”`

/** One request: where it is, what it changes, the reviewer's message, its page. `who`: say who sent it. */
export function requestLines(r: RequestItem, who = false): string[] {
  const headline =
    r.state === "rejected" && r.rejected
      ? r.rejected.by === "github"
        ? `✗ Closed in GitHub without merging · ${day(r.rejected.at)}`
        : `✗ Rejected by ${r.rejected.by} · ${day(r.rejected.at)}`
      : r.state === "stale"
        ? `! Out of date · ${day(r.outdated?.at ?? r.sentAt)}`
        : r.state === "submitted"
          ? `… Waiting for review · sent ${day(r.sentAt)}`
          : r.state === "approved"
            ? `✓ Approved${r.approved ? ` by ${r.approved.by} on ${day(r.approved.at)}` : ""} · waiting for the merge in GitHub`
            : `✓ Merged${r.approved ? ` · approved by ${r.approved.by} on ${day(r.approved.at)}` : ""}`
  const what = `${r.title}${r.title === r.tokens ? "" : ` (${r.tokens})`} · from ${r.from === "figma" ? "Figma" : "code"}${who && r.sentBy ? `, by ${r.sentBy}` : ""}`
  const why = r.state === "rejected" && r.rejected?.reason && r.rejected.by !== "github" ? quoted(r.rejected.reason) : r.state === "stale" && r.outdated?.reason ? r.outdated.reason : undefined
  return [headline, `  ${what}`, ...(why ? [`  ${why}`] : []), `  ${r.url}`]
}

/** The whole answer to `shadgentic status`. */
export function statusText(list: { designSystem?: string; requests: RequestItem[] }, all: boolean): string {
  const where = list.designSystem ? ` in ${list.designSystem}` : ""
  if (!list.requests.length) return all ? `No requests${where} yet.\n` : `No requests of yours${where} yet. Everyone's: npx shadgentic status --all\n`
  return `${all ? "Latest requests" : "Your requests"}${where}\n\n${list.requests.map((r) => requestLines(r, all).join("\n")).join("\n\n")}\n`
}

// The rejections already shown in this terminal, so each is said once (per Studio).
const announcedFile = () => join(homedir(), ".shadgentic", "announced.json")
function announced(): Record<string, string[]> {
  try {
    return JSON.parse(readFileSync(announcedFile(), "utf8")) as Record<string, string[]>
  } catch {
    return {}
  }
}
/** Remembers that `id`'s rejection was shown (by the waiting `propose`, or a notice). */
export function markAnnounced(code: string, ids: string[]) {
  const all = announced()
  const studio = studioFor(code)
  all[studio] = [...new Set([...(all[studio] ?? []), ...ids.map((id) => id.replace(/^sha256:/, ""))])].slice(-200)
  mkdirSync(dirname(announcedFile()), { recursive: true, mode: 0o700 })
  writeFileSync(announcedFile(), `${JSON.stringify(all, null, 2)}\n`)
}

/** Rejections of yours from the last 30 days not shown here yet: at most three, newest first. */
export function unannounced(requests: RequestItem[], seen: readonly string[], now = Date.now()): RequestItem[] {
  return requests.filter((r) => r.state === "rejected" && r.rejected && r.rejected.by !== "github" && !seen.includes(r.id) && now - Date.parse(r.rejected.at) < 30 * 86400_000).slice(0, 3)
}

/** Says, once, which of your requests were rejected since (best effort: Studio unreachable says nothing). */
export async function announceRejections(code: string, say: (text: string) => void) {
  const list = await listRequests(code, false, AbortSignal.timeout(5000))
  if (!list.ok) return
  const fresh = unannounced(list.requests, announced()[studioFor(code)] ?? [])
  if (!fresh.length) return
  say(`${fresh.map((r) => requestLines(r).join("\n")).join("\n\n")}\n  All your requests: npx shadgentic status\n\n`)
  markAnnounced(code, fresh.map((r) => r.id))
}
