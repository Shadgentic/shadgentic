// Moving Shadgentic's changes onto another upstream file: the pinned upstream file a component started
// from, and Shadgentic's file, give the changes (mostly class swaps: a value class for a token class);
// the target is the same component in another style (shadcn/ui's Radix files). Each changed line's
// class change lands on the target line of the same part (data-slot, or cva() variant key) with the
// most classes in common that still has every class the change removes, so functions in another order
// or a different primitive's markup don't matter.
// A change with no such line (a part the target doesn't have) is reported, never guessed.

import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"

/** Classes of a line: split on whitespace, double quotes and backticks (arbitrary variants keep their single quotes and parentheses). */
export const classes = (text: string): string[] => (text.match(/[^\s"`]+/g) ?? []).map((c) => c.replace(/,$/, ""))

export const minus = (a: string[], b: string[]): string[] => {
  const rest = [...b]
  return a.filter((x) => {
    const i = rest.indexOf(x)
    if (i < 0) return true
    rest.splice(i, 1)
    return false
  })
}

/** The pinned upstream file of a locked local file: the local file with its recorded patch reversed. */
export function pinnedUpstream(root: string, file: { local: { path: string }; modification?: { patch?: { path: string } } }): string {
  const local = readFileSync(join(root, file.local.path), "utf8")
  if (!file.modification?.patch) return local
  const tmp = mkdtempSync(join(tmpdir(), "sg-pinned-"))
  try {
    mkdirSync(dirname(join(tmp, file.local.path)), { recursive: true })
    writeFileSync(join(tmp, file.local.path), local)
    execFileSync("git", ["apply", "-R", resolve(root, file.modification.patch.path)], { cwd: tmp })
    return readFileSync(join(tmp, file.local.path), "utf8")
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** Changed lines from `a` to `b`, with each one's line index in `a`: hunks of equal length paired line by line, others as one block. */
function changes(a: string, b: string): [string, string, number][] {
  const tmp = mkdtempSync(join(tmpdir(), "sg-changes-"))
  try {
    writeFileSync(join(tmp, "a"), a)
    writeFileSync(join(tmp, "b"), b)
    const diff = spawnSync("git", ["diff", "--no-index", "-U0", "a", "b"], { cwd: tmp, encoding: "utf8" }).stdout
    const out: [string, string, number][] = []
    for (const hunk of diff.split(/^(?=@@ )/m).slice(1)) {
      const from = Number(/^@@ -(\d+)/.exec(hunk)![1]) - 1
      const lines = hunk.split("\n").slice(1)
      const removed = lines.filter((l) => l.startsWith("-")).map((l) => l.slice(1))
      const added = lines.filter((l) => l.startsWith("+")).map((l) => l.slice(1))
      if (removed.length === added.length) removed.forEach((r, i) => out.push([r, added[i]!, from + i]))
      else out.push([removed.join("\n"), added.join("\n"), from])
    }
    return out
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/**
 * Where each line sits in a component file: the part it styles (the element's data-slot, or the cva()
 * it belongs to) and, inside a cva(), its variant group and key (`slot:button`, `cva:buttonVariants/size.default`).
 */
export function anchors(lines: string[]): (string | undefined)[] {
  let scope: string | undefined
  let group: string | undefined
  return lines.map((l) => {
    const cva = /const\s+(\w+)\s*=\s*cva\(/.exec(l)
    if (cva || /^\s*(export\s+)?function\s+\w+/.test(l)) [scope, group] = [cva ? `cva:${cva[1]}` : undefined, undefined]
    const slot = /data-slot="([^"]+)"/.exec(l)
    if (slot) [scope, group] = [`slot:${slot[1]}`, undefined]
    const opens = /^\s*([\w-]+):\s*\{\s*$/.exec(l)
    if (opens && scope?.startsWith("cva:")) group = opens[1]
    const key = /^\s*([\w-]+|"[^"]+"):\s*\S/.exec(l)?.[1]
    return scope && key && group ? `${scope}/${group}.${key}` : scope
  })
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export interface Transplant {
  content: string
  /** Changes with no place in the target, described for review. */
  skipped: string[]
}

export function transplant(base: string, ours: string, target: string): Transplant {
  const lines = target.split("\n")
  const skipped: string[] = []
  const baseAnchors = anchors(base.split("\n"))
  const targetAnchors = anchors(lines)
  for (const [b, o, at] of changes(base, ours)) {
    // Parts can share a class string (a menu's checkbox and radio items): only the same part's line counts.
    const anchor = baseAnchors[at]
    const same = (i: number) => !anchor || targetAnchors[i] === anchor
    if (lines.some((l, i) => l === o && same(i))) continue
    const exact = b.includes("\n") ? -1 : lines.findIndex((l, i) => l === b && same(i))
    if (exact >= 0) {
      lines[exact] = o
      continue
    }
    const removed = minus(classes(b), classes(o))
    const added = minus(classes(o), classes(b))
    if (b.includes("\n") || o.includes("\n") || (!removed.length && !added.length)) {
      skipped.push(`${b.trim().slice(0, 120)} → ${o.trim().slice(0, 120)}`)
      continue
    }
    // A state variant of the other primitive (Base UI's data-popup-open:) has no Radix counterpart: up to
    // a fifth of the removed classes may be such variants, missing from the target; their replacements go too.
    const variant = (c: string) => (c.includes(":") ? c.slice(0, c.lastIndexOf(":") + 1) : undefined)
    let best = -1
    let score = 0
    let absent: string[] = []
    let tie = false
    // Only lines of the same part (and variant key) are candidates; a part the target doesn't have takes nothing.
    lines.forEach((l, i) => {
      if (anchor && targetAnchors[i] !== anchor) return
      const c = classes(l)
      const missing = removed.filter((x) => !c.includes(x))
      if (missing.length > removed.length / 5 || missing.some((x) => !variant(x))) return
      const s = classes(b).filter((x) => c.includes(x)).length / Math.max(classes(b).length, 1)
      if (s > score) [best, score, absent, tie] = [i, s, missing, false]
      else if (s === score && s > 0) tie = true
    })
    for (const x of absent) {
      removed.splice(removed.indexOf(x), 1)
      for (const a of added.filter((y) => variant(y) === variant(x))) added.splice(added.indexOf(a), 1)
    }
    // One best line, and without an anchor at least half the changed line's classes in common: otherwise the change is reported.
    if (best < 0 || tie || (!anchor && score < 0.5)) {
      skipped.push(`${b.trim().slice(0, 120)} → ${o.trim().slice(0, 120)}`)
      continue
    }
    // The added classes take the place of the first removed one; with none removed, they end the class string.
    let line = lines[best]!
    removed.forEach((x, i) => {
      const at = new RegExp(`(?<=["'\`\\s])${escape(x)}(?=["'\`\\s,])`)
      // The first removed class becomes the added ones; any other goes with one adjoining space.
      line = i === 0 && added.length ? line.replace(at, added.join(" ")) : line.replace(new RegExp(`(?<=["'\`])${escape(x)}(?:\\s|(?=["'\`]))|\\s${escape(x)}(?=["'\`\\s,])`), "")
    })
    if (!removed.length) {
      const end = line.replace(/\s*(["`])(\s*[,)]*\s*)$/, ` ${added.join(" ")}$1$2`)
      if (end === line) {
        skipped.push(`${b.trim().slice(0, 120)} → ${o.trim().slice(0, 120)}`)
        continue
      }
      line = end
    }
    lines[best] = line
  }
  return { content: lines.join("\n"), skipped }
}

/** A hand mapping of a change the transplant reports: on the one line carrying the class `in`, `from` becomes `to` (or `add` ends the class string). */
export interface Swap {
  in: string
  from?: string
  to?: string
  add?: string
}

/** Applies hand mappings; a marker on no line or on several, or a `from` the line lacks, throws rather than guesses. */
export function applySwaps(content: string, swaps: readonly Swap[]): string {
  const lines = content.split("\n")
  for (const s of swaps) {
    const at = lines.flatMap((l, i) => (classes(l).includes(s.in) ? [i] : []))
    if (at.length !== 1) throw new Error(`swap: ${at.length} lines carry ${s.in}`)
    const line = lines[at[0]!]!
    const next = s.from
      ? line.replace(new RegExp(`(?<=["'\`\\s])${escape(s.from)}(?=["'\`\\s,])`), s.to!)
      : line.replace(/\s*(["`])(\s*[,)]*\s*)$/, ` ${s.add}$1$2`)
    if (next === line) throw new Error(`swap: ${s.from ?? s.add} does not apply on the line carrying ${s.in}`)
    lines[at[0]!] = next
  }
  return lines.join("\n")
}
