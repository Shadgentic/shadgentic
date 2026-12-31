// `shadgentic propose`: proposes a design-system change from code, with a reason, to Studio. From a
// project's components: each component is compared with the Shadgentic version it was added from; a
// value class that replaced a component token class (h-button-height-default to h-11) becomes "the
// Button height token follows spacing 11", so the change reaches Figma too. Anything else that changed
// is listed as not proposable, never sent silently. From the governed stylesheet: a declaration edited
// by hand becomes a change to its token (a value, or `var(--other)` to follow another token). Or
// directly: a token and its new value.

import { execFile, spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { CANONICAL, COLOR_MODE, connectedTokens, governedStylesheet, literalFromCss, modelOf, MODES, proposeFromCode, readConfig, readSpecification, scaleRoots, takesValue, tokenSetsOf, type CodeChangeRequest, type Intent, type Proposal } from "@shadgentic/sync"
import { compareValues, customProperties, parseCssValue, resolveConfiguration } from "@shadgentic/tokens"
import { classes, classResolver, minus, projectOf, type AdoptData, type TokenProposal } from "./adopt.ts"

export interface ComponentChanges {
  /** Class swaps that are token changes. */
  proposals: TokenProposal[]
  /** Changed lines that aren't (layout, new classes, markup), by component, with why in plain words. */
  unmapped: { component: string; line: string; why: string }[]
}

type Resolver = ReturnType<typeof projectOf>["r"]

/** Changed line pairs from Shadgentic's file to the project's: hunks of equal length paired line by line, others whole. */
function changedLines(theirs: string, yours: string): [string, string][] {
  const tmp = mkdtempSync(join(tmpdir(), "sg-propose-"))
  try {
    writeFileSync(join(tmp, "a"), theirs)
    writeFileSync(join(tmp, "b"), yours)
    const diff = spawnSync("git", ["diff", "--no-index", "-U0", "a", "b"], { cwd: tmp, encoding: "utf8" }).stdout
    return diff
      .split(/^(?=@@ )/m)
      .slice(1)
      .flatMap((hunk) => {
        const lines = hunk.split("\n").slice(1)
        const removed = lines.filter((l) => l.startsWith("-")).map((l) => l.slice(1))
        const added = lines.filter((l) => l.startsWith("+")).map((l) => l.slice(1))
        return removed.length === added.length ? removed.map((r, i): [string, string] => [r, added[i]!]) : [[removed.join("\n"), added.join("\n")] as [string, string]]
      })
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const indent = (line: string) => /^\s*/.exec(line)![0].length

/** The cva variant a line of a component sets (variant default, size sm), or undefined for the base classes and anything else. */
export function variantOf(text: string, line: string): { group: string; name: string } | undefined {
  const lines = text.split("\n")
  const i = lines.indexOf(line)
  if (i < 0) return undefined
  // `default: "…"`, or `"icon-xs":` with its classes on the next line.
  const at = /^\s*["']?[\w-]+["']?:\s*["'`]/.test(lines[i]!) ? i : /^\s*["']?[\w-]+["']?:\s*$/.test(lines[i - 1] ?? "") ? i - 1 : -1
  if (at < 0) return undefined
  const parent = (from: number) => {
    for (let j = from - 1; j >= 0; j--) if (lines[j]!.trim() && indent(lines[j]!) < indent(lines[from]!)) return j
    return -1
  }
  const g = parent(at)
  const group = g >= 0 ? /^\s*([\w-]+):\s*\{\s*$/.exec(lines[g]!)?.[1] : undefined
  const v = g >= 0 ? parent(g) : -1
  if (!group || v < 0 || !/^\s*variants:\s*\{\s*$/.test(lines[v]!)) return undefined
  return { group, name: /^\s*["']?([\w-]+)/.exec(lines[at]!)![1]! }
}

/**
 * The classes on a line of a component: the words in its strings, comments left out. A comment or the
 * text between tags has none, so changing it is a markup or text change, never "isn't a token".
 */
export function lineClasses(line: string): string[] {
  const code = line.replace(/\{?\/\*.*?\*\/\}?/g, " ").replace(/(^|[\s,;)}\]])\/\/.*$/, "$1")
  return [...code.matchAll(/(["'`])((?:(?!\1).)*)\1/g)].flatMap((m) => classes(m[2]!))
}

/** Where a change sits (the component, its file as the project has it, the changed line), for saying why a class added there can't become a token change. */
interface Where {
  component: string
  text: string
  line: string
}

/** A token class added next to the component's own instead of replacing it: what happened, and what to do instead. */
function addedNextToOwn(cls: string, where: Where, r: Resolver): string | undefined {
  const key = r.key(cls)
  const own = (c: string) => key !== undefined && r.key(c) === key && !!r.token(c)?.startsWith(`sg.token.component.${where.component}.`)
  const beside = lineClasses(where.line).find((c) => c !== cls && own(c))
  if (beside) return `${cls} was added next to ${beside}, the component's own token class for the same thing, so there's no token to change. To change the token, replace ${beside} with ${cls}.`
  const variant = variantOf(where.text, where.line)
  const base = variant ? where.text.split("\n").find((l) => lineClasses(l).some(own) && !variantOf(where.text, l)) : undefined
  const token = base ? lineClasses(base).find(own) : undefined
  if (!variant || !token) return undefined
  const name = where.component.replace(/-/g, " ")
  const property = r.token(token)!.split(".").at(-1)!.replace(/-/g, " ")
  return `${cls} was added to the ${variant.name} ${variant.group} only. ${name[0]!.toUpperCase()}${name.slice(1)} has one ${property} token for every ${variant.group}, so this can't become a token change. To change every ${name}, replace ${token} in the base classes.`
}

/** Why classes left over from a swap can't become a token change, for the first one that can't. */
function whyNot(left: string[], removed: string[], r: Resolver, where: Where): string {
  const arbitrary = left.find((c) => c.includes("["))
  if (arbitrary) return `${arbitrary} isn't on the design system's scale, so it can't become a token. Use a scale class instead (rounded-lg, not rounded-[7px]).`
  const free = left.find((c) => !r.token(c))
  if (free) return `${free} isn't a design system token (layout, or a property components don't take from tokens), so it stays a code change.`
  if (left.length) return addedNextToOwn(left[0]!, where, r) ?? `${left[0]} is a token class, but it doesn't replace one of the component's own token classes, so there's no token to change.`
  return `${removed[0]} was removed: the component no longer reads that token, so it stays a code change.`
}

/** One component: its class swaps that are token changes, and what else changed. */
export function changesOf(component: string, theirs: string, yours: string, r: Resolver): ComponentChanges {
  const out: ComponentChanges = { proposals: [], unmapped: [] }
  for (const [t, y] of changedLines(theirs, yours)) {
    const removed = minus(lineClasses(t), lineClasses(y))
    const added = minus(lineClasses(y), lineClasses(t))
    const left: string[] = []
    for (const a of added) {
      const key = r.key(a)
      const was = removed.find((x) => key && r.key(x) === key && r.token(x)?.startsWith("sg.token.component."))
      const to = r.token(a)
      if (!was || !to) {
        left.push(a)
        continue
      }
      removed.splice(removed.indexOf(was), 1)
      out.proposals.push({ component, token: r.token(was)!, to, because: `${was} → ${a}`, line: y })
    }
    // What isn't a token class swap is listed: the classes left over, or the line itself (markup, text).
    if (left.length || removed.length) out.unmapped.push({ component, line: `${removed.join(" ") || "(nothing)"} → ${left.join(" ") || "(removed)"}`, why: whyNot(left, removed, r, { component, text: yours, line: y }) })
    else if (!added.length) out.unmapped.push({ component, line: y.trim().slice(0, 160) || t.trim().slice(0, 160), why: "markup or text changed, not a class, so it stays a code change." })
  }
  return out
}

/** Every component in the project that differs from the Shadgentic version it was added from. */
export function componentChanges(project: string, data: AdoptData): ComponentChanges {
  const p = projectOf(project, data, "propose")
  const all: ComponentChanges = { proposals: [], unmapped: [] }
  for (const name of p.present.filter((n) => p.catalog[n])) {
    const theirs = p.catalog[name]!.shadgentic
    let yours = p.toCanonical(readFileSync(join(p.dir.ui, `${name}.tsx`), "utf8"))
    const cn = /import \{ cn \} from "[^"]+"/.exec(theirs)?.[0]
    if (cn) yours = yours.replace(/import \{ cn \} from "[^"]+"/, cn)
    if (yours === theirs) continue
    const c = changesOf(name, theirs, yours, p.r)
    all.proposals.push(...c.proposals)
    all.unmapped.push(...c.unmapped)
  }
  return all
}

export interface StylesheetEdit {
  /** The declared variable, and whether in the .dark block. */
  name: string
  dark: boolean
  token: string
  /** What the contracts declare, and what the stylesheet says now. */
  was: string
  now: string
  /** The change: a CSS value, or the token a `var(--other)` follows. */
  value?: string
  alias?: string
}
export interface StylesheetChanges {
  proposals: StylesheetEdit[]
  /** Edits that can't become a token change, with why. */
  refused: { name: string; dark: boolean; now: string; reason: string }[]
}

/**
 * Hand edits to the governed stylesheet: its :root and .dark declarations that no longer say what the
 * contracts generate. Once the change is approved and merged, the contracts generate the edited value,
 * so the edit isn't found again.
 */
export function stylesheetChanges(project: string): StylesheetChanges {
  const config = readConfig(project)
  if (!config.ok) throw new Error(`Run \`shadgentic init .\` first: ${config.error}`)
  const out: StylesheetChanges = { proposals: [], refused: [] }
  const file = join(project, config.config.stylesheet)
  if (!existsSync(file)) return out
  const css = readFileSync(file, "utf8")
  const spec = readSpecification(join(project, config.config.specification))
  const expected = governedStylesheet(spec.codeBinding, spec.documents).css
  type Mapping = { token: string; transform: { name: string; params: { name: string; unit?: string } } }
  const mappings = ((spec.codeBinding.tokens ?? []) as Mapping[]).filter((m) => m.transform?.name === "css-variable" || m.transform?.name === "css-ratio")
  const mappingOf = new Map(mappings.map((m) => [m.transform.params.name, m]))
  type Token = { id: string; tier?: string; type: string; value?: unknown; values?: { value: unknown }[] }
  const tokens = new Map(tokenSetsOf(spec.documents).flatMap((f) => (JSON.parse(f.content).tokens as Token[]).map((t) => [t.id, t] as const)))
  const roots = scaleRoots(tokens.values())
  // Equal as written, or as values (0.5rem and 8px are one value).
  const same = (a: string, b: string) => {
    if (a === b) return true
    const [x, y] = [parseCssValue(a), parseCssValue(b)]
    return x.ok && y.ok && compareValues(x.value, y.value).status === "match"
  }
  const light = customProperties(expected, ":root")
  for (const [selector, dark] of [[":root", false], [".dark", true]] as const) {
    const was = customProperties(expected, selector)
    for (const [name, now] of customProperties(css, selector)) {
      // A variable the same in both modes is declared only in :root.
      const before = was.get(name) ?? (dark ? light.get(name) : undefined)
      if (before === undefined || same(before, now)) continue
      const m = mappingOf.get(name)
      const refuse = (reason: string) => out.refused.push({ name, dark, now, reason })
      const token = m && tokens.get(m.token)
      if (!m || !token) {
        refuse("not a token")
        continue
      }
      const follows = /^var\((--[a-z0-9-]+)\)$/.exec(now)?.[1]
      if (follows) {
        const target = mappingOf.get(follows)
        if (!target || target.transform.name !== "css-variable" || target.transform.params.unit) refuse(`${follows} is not a token it can follow`)
        else out.proposals.push({ name, dark, token: m.token, was: before, now, alias: target.token })
        continue
      }
      if (m.transform.name === "css-ratio") {
        refuse("a ratio of another token: change that token, or this one in Figma")
        continue
      }
      if (!takesValue(token, roots)) {
        // A colour with transparency (oklch(1 0 0 / 0.8)) is one of the alpha tokens: the page background at 80%.
        const alpha = token.type === "color" && /\/\s*[\d.]+%?\s*\)\s*$/.test(now)
        refuse(alpha ? `not a scale value, not proposed. A colour with transparency follows an alpha token, the colour at that opacity: npx shadgentic propose --token ${m.token} --alias sg.token.semantic.alpha.background.80` : "not a scale value, not proposed")
        continue
      }
      const current = (token.value ?? token.values?.[0]?.value ?? {}) as Parameters<typeof literalFromCss>[2]
      const literal = literalFromCss(now, token.type, current)
      if (!literal.ok) refuse(literal.error)
      else out.proposals.push({ name, dark, token: m.token, was: before, now, value: now })
    }
  }
  return out
}

/** What each token follows in the project's design system: its canonical configuration, light or dark mode. */
/** A project's design system: what each token follows in its own configuration (light, or dark). */
function designSystem(project: string) {
  const config = readConfig(project)
  if (!config.ok) throw new Error(`Run \`shadgentic init .\` first: ${config.error}`)
  const spec = readSpecification(join(project, config.config.specification))
  const model = modelOf(spec.documents)
  type Slot = { select?: Record<string, string>; value: { alias?: string } }
  type Token = { id: string; axes?: string[]; value?: Slot["value"]; values?: Slot[] }
  const tokens = new Map(tokenSetsOf(spec.documents).flatMap((f) => (JSON.parse(f.content).tokens as Token[]).map((t) => [t.id, t] as const)))
  const selection = (dark: boolean) => {
    const r = resolveConfiguration(model, CANONICAL, { [COLOR_MODE]: dark ? MODES.dark : MODES.light })
    return r.ok ? r.selection : new Map<string, string>()
  }
  const aliasOf = (token: string, dark: boolean) => {
    const s = selection(dark)
    const t = tokens.get(token)
    return (t?.values ?? (t?.value ? [{ value: t.value }] : [])).find((v) => Object.entries(v.select ?? {}).every(([axis, value]) => s.get(axis) === value))?.value.alias
  }
  // In a company's specification shadcn's tokens only follow readable ones (button.radius follows
  // button/radius, the variable designers see in Figma): a change goes to the readable token, so it stays in that layer.
  const readableOf = (token: string, dark: boolean) => {
    const a = aliasOf(token, dark)
    return !token.startsWith("sg.token.sg-") && a?.startsWith("sg.token.sg-") ? a : token
  }
  return { spec, tokens, selection, aliasOf, readableOf }
}

/** Swaps one class on a line for another, as a whole class. */
const swapClass = (line: string, from: string, to: string) => line.replace(new RegExp(`(^|[\\s"'\`])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s"'\`]|$)`), `$1${to}`)

/**
 * After an approved code proposal merges, the component still has the value class (rounded-lg) while its
 * token (Card's radius) now follows that value: puts the token class back. A swap whose token doesn't follow
 * the proposed value yet (still in review, or declined) is left alone and listed.
 */
export function restore(project: string, data: AdoptData): { restored: TokenProposal[]; waiting: TokenProposal[] } {
  const ds = designSystem(project)
  // Merged: the token (or the readable token it follows) now follows the proposed value.
  const merged = (token: string, to: string, dark: boolean) => ds.aliasOf(ds.readableOf(token, dark), dark) === ds.readableOf(to, dark)
  const { dir } = projectOf(project, data, "propose --restore")
  const out = { restored: [] as TokenProposal[], waiting: [] as TokenProposal[] }
  const changes = componentChanges(project, data).proposals
  for (const component of new Set(changes.map((p) => p.component))) {
    const file = join(dir.ui, `${component}.tsx`)
    let text = readFileSync(file, "utf8")
    const now = new Map<string, string>()
    for (const p of changes.filter((c) => c.component === component)) {
      const [was, cls] = p.because.split(" → ") as [string, string]
      if (!merged(p.token, p.to, was.startsWith("dark:"))) {
        out.waiting.push(p)
        continue
      }
      out.restored.push(p)
    }
    writeFileSync(file, swapBack(text, out.restored.filter((p) => p.component === component)))
  }
  return out
}

/** `text` with each proposal's value class put back on its token class, on the line it changed; a line `text` doesn't have is left. */
export function swapBack(text: string, proposals: readonly TokenProposal[]): string {
  const now = new Map<string, string>()
  for (const p of proposals) {
    const [was, cls] = p.because.split(" → ") as [string, string]
    const line = now.get(p.line!) ?? p.line!
    const back = swapClass(line, cls, was)
    text = text.replace(line, back)
    now.set(p.line!, back)
  }
  return text
}

/**
 * Why `after` isn't `before` with some classes put back on the token class of one of `tokens` (none: it
 * is). Studio's check on a component the developer had committed with a value class, which `propose`
 * puts back on its token class in the same pull request.
 */
export function onlyTokenClasses(project: string, before: string, after: string, tokens: readonly string[]): string | undefined {
  const { spec, readableOf } = designSystem(project)
  const r = classResolver(spec.codeBinding, spec.documents)
  const changed = (cls: string) => {
    const t = r.token(cls)
    return !!t && (tokens.includes(t) || tokens.includes(readableOf(t, false)) || tokens.includes(readableOf(t, true)))
  }
  const [a, b] = [before.split("\n"), after.split("\n")]
  if (a.length !== b.length) return "it adds or removes lines"
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue
    const removed = minus(lineClasses(a[i]!), lineClasses(b[i]!))
    const added = minus(lineClasses(b[i]!), lineClasses(a[i]!))
    let line = a[i]!
    for (const cls of added) {
      const was = removed.find((x) => r.key(x) !== undefined && r.key(x) === r.key(cls))
      if (!was || !changed(cls)) return `line ${i + 1} changes more than a class going back to its token class`
      removed.splice(removed.indexOf(was), 1)
      line = swapClass(line, was, cls)
    }
    if (removed.length || line !== b[i]) return `line ${i + 1} changes more than a class going back to its token class`
  }
  return undefined
}

/**
 * The proposal for the picked token changes, against the project's design system at its current commit.
 * A token that varies (by style, by colour mode) changes in the project's own configuration: the canonical
 * one, in light mode, or dark mode for a change made under a dark: variant (`dark`).
 */
export function proposalFor(project: string, requests: (CodeChangeRequest & { dark?: boolean })[], intent: Intent): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const config = readConfig(project)
  if (!config.ok) return { ok: false, errors: [`Run \`shadgentic init .\` first: ${config.error}`] }
  const git = (...a: string[]) => spawnSync("git", a, { cwd: project, encoding: "utf8" }).stdout.trim()
  const commit = git("rev-parse", "HEAD")
  if (!/^[0-9a-f]{40}$/.test(commit)) return { ok: false, errors: ["propose needs a git repository with at least one commit."] }
  return changeFor(project, requests, intent, commit, git("config", "user.name") || "cli")
}

/** The proposal for the picked token changes, made against the design system as it is on disk (proposalFor, check --fix). */
export function changeFor(project: string, requests: (CodeChangeRequest & { dark?: boolean })[], intent: Intent, commit: string, author: string): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const { spec, tokens, selection, readableOf } = designSystem(project)
  const resolved = requests.map(({ dark, ...q }): CodeChangeRequest => {
    if (q.select) return q
    const r = { ...q, token: readableOf(q.token, !!dark), ...(q.alias ? { alias: readableOf(q.alias, !!dark) } : {}) }
    const of = tokens.get(r.token)?.axes ?? []
    if (!of.length) return r
    const s = selection(!!dark)
    return { ...r, select: Object.fromEntries(of.flatMap((a) => (s.get(a) ? [[a, s.get(a)!]] : []))) }
  })
  return proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: resolved, commit, author, connected: connectedTokens(spec.documents), intent })
}

/** A token in plain words: sg.token.sg-component.button.radius → Button radius. */
export const tokenWords = (token: string) => {
  const w = token.replace(/^sg\.token\.(sg-component\.|sg-semantic\.|component\.|semantic\.|base\.)?/, "").replace(/[.-]/g, " ")
  return w.charAt(0).toUpperCase() + w.slice(1)
}

/** Where the saved sign-in sends to: hosted Studio for hosted access (sgp_…), else Studio on this computer. */
export const studioFor = (code: string) => process.env.SHADGENTIC_STUDIO ?? (code.startsWith("sgp_") ? "https://studio.shadgentic.com" : "http://127.0.0.1:4317")

const signInAgain = async (res: Response) => {
  const error = String(((await res.json().catch(() => ({}))) as { error?: unknown }).error ?? "")
  return `${/expired/.test(error) ? "Your sign-in has expired." : "Studio didn't accept your sign-in: it was stopped, or its design system was deleted."} Run \`shadgentic login\` to sign in again.`
}

/**
 * Sends a proposal to Studio; the address of the request, or why not. With `branch` (pushed, holding the
 * change), Studio opens the pull request from it and says which; `check`: why Studio couldn't add its check.
 */
export async function send(proposal: Proposal, code: string, branch?: { name: string; head: string }): Promise<{ ok: true; url: string; pullRequest?: { url: string; number: number }; check?: string } | { ok: false; reason: string }> {
  const studio = studioFor(code)
  let res: Response
  try {
    res = await fetch(`${studio}/api/proposals`, { method: "POST", headers: { authorization: `Bearer ${code}`, "content-type": "application/json" }, body: JSON.stringify(branch ? { proposal, branch } : proposal) })
  } catch {
    return { ok: false, reason: `Can't reach Studio at ${studio}.` }
  }
  if (res.status === 401) return { ok: false, reason: await signInAgain(res) }
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; url?: string; errors?: string[]; error?: string; pullRequest?: { url: string; number: number }; check?: string }
  if (!body.ok || !body.id) return { ok: false, reason: body.errors?.join("; ") ?? body.error ?? `Studio answered ${res.status}.` }
  return { ok: true, url: body.url ?? `${studio}/proposals/${body.id.slice(7)}`, ...(body.pullRequest ? { pullRequest: body.pullRequest } : {}), ...(body.check ? { check: body.check } : {}) }
}

/** Where a request is in Studio (it asks GitHub first, so a merge shows); `gone`: Studio won't say, and asking again won't help. */
export type RequestStatus = { state: string; approvedBy?: string; rejectedBy?: string; reason?: string; merged?: boolean; pullRequest?: { url: string; number: number }; check?: string }
export async function requestStatus(id: string, code: string): Promise<{ ok: true; status: RequestStatus } | { ok: false; reason: string; gone?: true }> {
  const studio = studioFor(code)
  let res: Response
  try {
    res = await fetch(`${studio}/api/proposals?id=${id.replace(/^sha256:/, "")}`, { headers: { authorization: `Bearer ${code}` } })
  } catch {
    return { ok: false, reason: `Can't reach Studio at ${studio}.` }
  }
  if (res.status === 401) return { ok: false, reason: await signInAgain(res), gone: true }
  const body = (await res.json().catch(() => ({}))) as RequestStatus & { error?: string }
  if (res.status === 404 || res.status === 403) return { ok: false, reason: body.error ?? `Studio answered ${res.status}.`, gone: true }
  if (!res.ok || typeof body.state !== "string") return { ok: false, reason: body.error ?? `Studio answered ${res.status}.` }
  return { ok: true, status: body }
}

/** The access `shadgentic login` saved, readable only by this user (SHADGENTIC_CODE overrides it). */
const credentials = () => join(homedir(), ".shadgentic", "credentials.json")
export function savedCode(): string | undefined {
  if (process.env.SHADGENTIC_CODE) return process.env.SHADGENTIC_CODE
  try {
    return (JSON.parse(readFileSync(credentials(), "utf8")) as { code?: string }).code
  } catch {
    return undefined
  }
}
export function saveCode(code: string) {
  mkdirSync(dirname(credentials()), { recursive: true, mode: 0o700 })
  writeFileSync(credentials(), `${JSON.stringify({ code }, null, 2)}\n`, { mode: 0o600 })
  chmodSync(credentials(), 0o600)
}

/** Opens a page of the Studio being signed in to (or a pull request on GitHub), in the default browser; the page is printed too, in case it can't. */
export function openPage(url: string, studio: string) {
  const u = new URL(url)
  if (u.origin !== new URL(studio).origin && !(u.origin === "https://github.com" && /^\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(u.pathname))) return
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : ["xdg-open", [url]]
  execFile(cmd as string, args as string[], () => {})
}

/**
 * `shadgentic login`: signs the CLI in through the browser, like the Figma plugin. Studio's page shows
 * a code to compare with the one printed here; once the person allows it, the access is saved.
 */
export async function signIn(say: (text: string) => void): Promise<{ ok: true; studio: string } | { ok: false; reason: string }> {
  const studio = process.env.SHADGENTIC_STUDIO ?? "https://studio.shadgentic.com"
  const post = (path: string, body: unknown) => fetch(`${studio}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  let s: { id: string; secret: string; code: string; url: string; interval: number; expiresIn: number }
  try {
    const res = await post("/api/plugin/sign-in", { client: "cli", label: basename(process.cwd()) })
    const body = (await res.json().catch(() => ({}))) as typeof s & { error?: string }
    if (!res.ok || typeof body.url !== "string") return { ok: false, reason: body.error ?? `Studio answered ${res.status}.` }
    s = body
  } catch {
    return { ok: false, reason: `Can't reach Studio at ${studio}.` }
  }
  say(`Allow the sign-in in your browser: ${s.url}\nAllow it only if the page shows this code: ${s.code}\n`)
  openPage(s.url, studio)
  const until = Date.now() + s.expiresIn * 1000
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, s.interval * 1000))
    // Studio out of reach for a moment: the next look tries again, until the sign-in expires.
    const res = await post("/api/plugin/sign-in/poll", { id: s.id, secret: s.secret }).catch(() => undefined)
    if (!res || res.status === 202) continue
    const body = (await res.json().catch(() => ({}))) as { token?: unknown; error?: unknown }
    if (!res.ok || typeof body.token !== "string") return { ok: false, reason: String(body.error ?? "The sign-in ended.") }
    saveCode(body.token)
    return { ok: true, studio }
  }
  return { ok: false, reason: "The sign-in expired." }
}
