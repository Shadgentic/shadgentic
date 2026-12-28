// Token change proposals over the real specification (M2): detection, identity, application,
// staleness and conflicts, review, governed CSS and the code → Figma round trip.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { withAgreedValues } from "@shadgentic/tokens"
import {
  agreedAfter,
  applyProposal,
  catchUp,
  detectFigmaChanges,
  fileIdentity,
  figmaUpdates,
  intentOf,
  parseProposal,
  connectedTokens,
  proposeFromCode,
  readSpecification,
  revertProposal,
  reviewProposal,
  tokenSetsOf,
  verifyFigmaUpdates,
  withId,
  digestText,
  writeGovernedCss,
  type Proposal,
} from "../src/index.ts"

type Obj = Record<string, any>
const repo = fileURLToPath(new URL("../../..", import.meta.url))
const spec = readSpecification(join(repo, "packages/specification"))
const css = readFileSync(join(repo, "apps/website/src/app/globals.css"), "utf8")
const COMMIT = "0".repeat(40)
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const sets = tokenSetsOf(spec.documents)
const detect = (snapshot: Obj) => detectFigmaChanges({ snapshot: snapshot as never, baseline: spec.baselineSnapshot, binding: spec.figmaBinding, tokenSets: sets, commit: COMMIT, file: "canonical" })
const variable = (s: Obj, collection: string, name: string) => (s.variables as Obj[]).find((v) => v.collection === collection && v.name === name)!
const tokens = new Map(sets.flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id, t] as const)))
const bindingOf = (token: string) => (spec.figmaBinding.variables as Obj[]).find((v) => v.token === token)!

// The literal primitive behind --primary in light mode: the governed CSS end to end.
const LIGHT = "sg.config.color-mode.light"
const literalBehind = (id: string): string => {
  const t = tokens.get(id)!
  const def = t.value ?? (t.values as Obj[]).find((x) => Object.values(x.select).includes(LIGHT))?.value ?? (t.values as Obj[])[0].value
  return "alias" in def ? literalBehind(def.alias) : id
}
const primaryToken = (spec.codeBinding.tokens as Obj[]).find((m) => m.transform.params.name === "--primary")!.token as string
const primitive = literalBehind(primaryToken)

describe("Figma detection", () => {
  it("finds nothing in the committed snapshot: the contracts and Figma agree", () => {
    const p = detect(spec.baselineSnapshot)
    expect([p.changes, p.surfaced]).toEqual([[], []])
    expect(p.baseline.tokenSets).toEqual({})
  })

  it("turns a changed literal of a reversible variable into exactly one slot change, with its baseline", () => {
    const s = clone(spec.baselineSnapshot) as Obj
    const b = bindingOf(primitive)
    const v = variable(s, b.collection, b.name)
    const mode = Object.keys(v.values)[0]!
    v.values[mode] = { color: { components: [0.5, 0.25, 0.125], alpha: 1 } }
    const p = detect(s)
    expect(p.surfaced).toEqual([])
    expect(p.changes).toHaveLength(1)
    expect(p.changes[0]).toMatchObject({ token: primitive, after: { literal: { color: { space: "srgb", components: [0.5, 0.25, 0.125], alpha: 1 } } }, figma: { collection: b.collection, name: b.name, mode } })
    expect(Object.keys(p.baseline.tokenSets)).toEqual([p.changes[0]!.tokenSet])
    expect(parseProposal(JSON.parse(JSON.stringify(p)))).toEqual({ ok: true, proposal: p })
  })

  it("turns a re-pointed reference into a change; surfaces lossy, new, deleted and mistyped references", () => {
    const s = clone(spec.baselineSnapshot) as Obj
    const vars = s.variables as Obj[]
    const binding = new Map((spec.figmaBinding.variables as Obj[]).map((v) => [`${v.collection}::${v.name}`, v]))
    const pick = (f: (v: Obj, slot: Obj, b: Obj) => boolean) =>
      vars.find((v) => {
        const b = binding.get(`${v.collection}::${v.name}`)
        const t = b && tokens.get(b.token)
        const slot = t && (t.value ?? (t.values as Obj[] | undefined)?.[0]?.value)
        return t && slot && f(v, slot, b) && Object.keys(v.values).length === 1
      })!
    const alias = pick((v, slot, b) => "alias" in slot && "alias" in (Object.values(v.values)[0] as Obj) && b.reversibility === "reversible")
    const typeOf = (v: Obj) => tokens.get(binding.get(`${v.collection}::${v.name}`)?.token)?.type
    const aliasToken = binding.get(`${alias.collection}::${alias.name}`)!.token as string
    const current = (Object.values(alias.values)[0] as Obj).alias
    // Another bound variable of the same token type: a reference edit, now a reviewed change.
    const other = vars.find((v) => v !== alias && typeOf(v) === typeOf(alias) && binding.get(`${v.collection}::${v.name}`)?.reversibility === "reversible" && !(v.collection === current.collection && v.name === current.name))!
    alias.values[Object.keys(alias.values)[0]!] = { alias: { collection: other.collection, name: other.name } }
    // A reference to a variable of another type stays surfaced.
    const second = vars.find((v) => v !== alias && v !== other && "alias" in (Object.values(v.values)[0] as Obj) && binding.get(`${v.collection}::${v.name}`)?.reversibility === "reversible" && Object.keys(v.values).length === 1)!
    const mistyped = vars.find((v) => typeOf(v) && typeOf(v) !== typeOf(second))!
    second.values[Object.keys(second.values)[0]!] = { alias: { collection: mistyped.collection, name: mistyped.name } }
    const lossy = vars.find((v) => binding.get(`${v.collection}::${v.name}`)?.reversibility === "lossy")!
    lossy.values[Object.keys(lossy.values)[0]!] = { color: { components: [0.1, 0.2, 0.3], alpha: 1 } }
    const deleted = vars.findIndex((v) => v.collection === "Primitives" && v.name !== alias.name)
    const gone = vars.splice(deleted, 1)[0]!
    vars.push({ ...clone(vars[0]!), name: "brand-new/variable" })
    const p = detect(s)
    expect(p.changes.map((c) => [c.token, c.after])).toEqual([[aliasToken, { alias: binding.get(`${other.collection}::${other.name}`)!.token }]])
    const kinds = p.surfaced.map((x) => x.kind).sort()
    expect(kinds).toEqual(["alias-change", "lossy", "missing-variable", "new-variable"].sort())
    expect(p.surfaced.find((x) => x.kind === "missing-variable")!.figma).toEqual({ collection: gone.collection, name: gone.name })
  })

  it("checks file identity by file key and library keys, never by names", () => {
    expect(fileIdentity(spec.baselineSnapshot, spec.figmaBinding)).toEqual({ ok: true })
    const other = clone(spec.baselineSnapshot) as Obj
    other.source.private.fileKey = "SomeOtherFile0000000000"
    expect(fileIdentity(other as never, spec.figmaBinding).ok).toBe(false)
    const copy = clone(spec.baselineSnapshot) as Obj
    copy.variables[0].private.key = "f".repeat(40)
    expect(fileIdentity(copy as never, spec.figmaBinding)).toMatchObject({ ok: false })
  })
})

describe("bringing a file up to date", () => {
  it("lists the variables a file lacks and every value that differs; a matching file needs nothing", () => {
    expect(catchUp(spec.baselineSnapshot, spec.baselineSnapshot)).toEqual({ create: [], updates: [], remove: [] })
    const file = clone(spec.baselineSnapshot) as Obj
    const changed = (file.variables as Obj[]).find((v) => v.collection === "Mode" && v.name === "component/button/destructive/bg")!
    const original = clone(changed.values.Light)
    changed.values.Light = { color: { components: [1, 0, 0], alpha: 1 } }
    const removed = (file.variables as Obj[]).findIndex((v) => v.collection === "Mode" && v.name === "component/field/bg")
    const gone = file.variables.splice(removed, 1)[0]
    file.variables.push({ ...clone(gone), collection: "Mode", name: "extra/only-in-this-file" })
    const r = catchUp(file as never, spec.baselineSnapshot)
    expect(r.create).toEqual([{ collection: "Mode", name: "component/field/bg", resolvedType: gone.resolvedType }])
    expect(r.updates).toEqual(
      expect.arrayContaining([
        { collection: "Mode", name: "component/button/destructive/bg", mode: "Light", value: original },
        ...Object.entries(gone.values).map(([mode, value]) => ({ collection: "Mode", name: "component/field/bg", mode, value })),
      ]),
    )
    expect(r.updates).toHaveLength(1 + Object.keys(gone.values).length)
    // A variable the design system doesn't have, in one of its collections, is removed; another collection is the file's own.
    expect(r.remove).toEqual([{ collection: "Mode", name: "extra/only-in-this-file" }])
    file.variables.push({ ...clone(gone), collection: "Our own collection", name: "anything" })
    expect(catchUp(file as never, spec.baselineSnapshot).remove).toEqual([{ collection: "Mode", name: "extra/only-in-this-file" }])
  })

  it("compares numbers as Figma stores them (32-bit), so a written value isn't listed again", () => {
    const want = clone(spec.baselineSnapshot) as Obj
    const v = (want.variables as Obj[]).find((x) => x.collection === "Mode" && x.name === "component/button/destructive/bg")!
    v.values.Light = { color: { components: [0.1, 0.2, 0.3], alpha: 0.1 } }
    const file = clone(want) as Obj
    const stored = (file.variables as Obj[]).find((x) => x.collection === "Mode" && x.name === "component/button/destructive/bg")!
    stored.values.Light = { color: { components: [0.1, 0.2, 0.3].map(Math.fround), alpha: Math.fround(0.1) } }
    expect(Math.fround(0.1)).not.toBe(0.1)
    expect(catchUp(file as never, want as never)).toEqual({ create: [], updates: [], remove: [] })
    // A real difference is still listed.
    stored.values.Light = { color: { components: [0.1, 0.2, 0.31], alpha: 0.1 } }
    expect(catchUp(file as never, want as never).updates).toHaveLength(1)
  })
})

describe("applying and reviewing", () => {
  const changed = () => {
    const s = clone(spec.baselineSnapshot) as Obj
    const b = bindingOf(primitive)
    const v = variable(s, b.collection, b.name)
    v.values[Object.keys(v.values)[0]!] = { color: { components: [0.5, 0.25, 0.125], alpha: 1 } }
    return detect(s)
  }

  it("changes only the named slot, byte for byte elsewhere", () => {
    const p = changed()
    const r = applyProposal(sets, p)
    if (!r.ok) throw new Error([...r.stale, ...r.conflicts].join("\n"))
    expect(r.files.map((f) => f.path)).toEqual([p.changes[0]!.tokenSet])
    const before = sets.find((f) => f.path === p.changes[0]!.tokenSet)!.content.split("\n")
    const after = r.files[0]!.content.split("\n")
    expect(after.length).toBe(before.length)
    expect(after.filter((l, i) => l !== before[i]).length).toBeLessThanOrEqual(3)
  })

  it("refuses a stale proposal and a conflicting one", () => {
    const p = changed()
    const moved = sets.map((f) => (f.path === p.changes[0]!.tokenSet ? { ...f, content: f.content.replace(/\n$/, "\n\n") } : f))
    expect(applyProposal(moved, p)).toMatchObject({ ok: false, stale: [expect.stringContaining("changed since the proposal's baseline")] })
    const wrong = withId({ ...p, changes: [{ ...p.changes[0]!, before: { literal: { color: { space: "srgb", components: [0, 0, 0], alpha: 1 } } } }] })
    expect(applyProposal(sets, wrong)).toMatchObject({ ok: false, conflicts: [expect.stringContaining("not the one the change replaces")] })
  })

  it("reviews: valid specification, resolved before and after, and the impact on --primary", () => {
    const r = reviewProposal(spec.documents, changed())
    expect([r.ok, r.validation]).toEqual([true, []])
    expect(r.changes[0]!.resolved.light.after).toEqual({ type: "color", space: "srgb", components: [0.5, 0.25, 0.125], alpha: 1, ...(r.changes[0]!.resolved.light.after as Obj) })
    expect(r.impact.tokens).toContain(primaryToken)
    expect(r.impact.platformMappings.some((m) => m.binding === spec.codeBinding.id && m.token === primaryToken)).toBe(true)
  })

  it("rewrites only governed declarations, and each rewritten value is in parity", () => {
    const r = reviewProposal(spec.documents, changed())
    const out = writeGovernedCss(css, spec.codeBinding, spec.documents, r.applied!)
    expect(out.edits.find((e) => e.name === "--primary" && e.selector === ":root")).toBeTruthy()
    const governed = new Set((spec.codeBinding.tokens as Obj[]).map((m) => m.transform.params.name))
    for (const e of out.edits) expect(governed.has(e.name)).toBe(true)
    // Outside the rewritten declarations, every line is unchanged.
    const a = css.split("\n")
    const b = out.css.split("\n")
    expect(b.length).toBe(a.length)
    expect(a.filter((l, i) => l !== b[i]).length).toBe(out.edits.length)
    expect(writeGovernedCss(css, spec.codeBinding, spec.documents, spec.documents)).toEqual({ css, edits: [], surfaced: [] })
  })
})

describe("code-originated proposals and the Figma round trip", () => {
  it("propose a literal from CSS, quantized as Figma stores it, and refuse references", () => {
    const r = proposeFromCode({ tokenSets: sets, requests: [{ token: primitive, value: "oklch(0.6 0.1 30)" }], commit: COMMIT, author: "test" })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    const c = r.proposal.changes[0]!.after as Obj
    for (const x of c.literal.color.components) expect(Math.fround(x)).toBe(x)
    // Hex, as designers write it: #rrggbb, the short form and alpha.
    const hex = (value: string) => {
      const h = proposeFromCode({ tokenSets: sets, requests: [{ token: primitive, value }], commit: COMMIT, author: "test" })
      if (!h.ok) throw new Error(h.errors.join("\n"))
      return h.proposal.changes[0]!.after as Obj
    }
    expect(hex("#336699").literal.color).toEqual({ space: "srgb", components: [0.2, 0.4, 0.6].map(Math.fround), alpha: 1 })
    expect(hex("#369")).toEqual(hex("#336699"))
    expect(hex("#33669980").literal.color.alpha).toBe(Math.fround(128 / 255))
    expect(proposeFromCode({ tokenSets: sets, requests: [{ token: primitive, value: "#12345" }], commit: COMMIT, author: "test" })).toMatchObject({ ok: false, errors: [expect.stringContaining("not a supported CSS value")] })
    // A slot that follows another token gets its own value only when asked for explicitly.
    const slot = { token: primaryToken, select: { "sg.config.axis.color-mode": LIGHT } }
    const propose = (req: Obj) => proposeFromCode({ tokenSets: sets, requests: [{ ...slot, ...req }], commit: COMMIT, author: "test" })
    expect(propose({ value: "oklch(0.6 0.1 30)" })).toMatchObject({ ok: false, errors: [expect.stringContaining("must be asked for explicitly")] })
    expect(propose({ value: "oklch(0.6 0.1 30)", detach: true })).toMatchObject({ ok: true, proposal: { changes: [{ after: { literal: { color: { space: "srgb" } } } }] } })
  })

  it("re-points a reference to another token of the same type, and refuses other types and itself", () => {
    const def = (tokens.get(primaryToken)!.values as Obj[]).find((x) => Object.values(x.select).includes(LIGHT))!.value
    const sameType = [...tokens.values()].find((t) => t.type === "color" && t.id !== primaryToken && t.id !== def.alias)!
    const slot = { token: primaryToken, select: { "sg.config.axis.color-mode": LIGHT } }
    const propose = (req: Obj) => proposeFromCode({ tokenSets: sets, requests: [{ ...slot, ...req }], commit: COMMIT, author: "test" })
    const r = propose({ alias: sameType.id })
    expect(r).toMatchObject({ ok: true, proposal: { changes: [{ before: def, after: { alias: sameType.id } }] } })
    expect(reviewProposal(spec.documents, (r as { proposal: Proposal }).proposal).ok).toBe(true)
    const dimension = [...tokens.values()].find((t) => t.type === "dimension")!
    expect(propose({ alias: dimension.id })).toMatchObject({ ok: false, errors: [expect.stringContaining("is a dimension token")] })
    expect(propose({ alias: primaryToken })).toMatchObject({ ok: false, errors: [expect.stringContaining("can't follow itself")] })
    expect(propose({ value: "#000", alias: sameType.id })).toMatchObject({ ok: false })
  })

  it("allows no arbitrary values: above the base scale a token only follows a scale token", () => {
    const tight = "sg.token.heading.letter-spacing.tight"
    const propose = (req: Obj) => proposeFromCode({ tokenSets: sets, requests: [req as never], commit: COMMIT, author: "test" })
    expect(propose({ token: tight, value: "1px" })).toMatchObject({ ok: false, errors: [expect.stringContaining("can only follow a scale token")] })
    const followed = propose({ token: tight, alias: "sg.token.base.letter-spacing.tight" })
    if (!followed.ok) throw new Error(followed.errors.join("\n"))
    expect(reviewProposal(spec.documents, followed.proposal).validation).toEqual([])
    // The same change written by hand as a value can never be approved.
    const forged = { ...followed.proposal, changes: [{ ...followed.proposal.changes[0]!, after: { literal: { dimension: { value: 1, unit: "px" } } } }] }
    expect(reviewProposal(spec.documents, forged).validation).toEqual([expect.stringContaining("can only follow a scale token")])
    // Colors too: a semantic color follows a palette color, never a value of its own.
    const accent = { token: "sg.token.semantic.accent", select: { "sg.config.axis.color-mode": LIGHT } }
    expect(propose({ ...accent, value: "#336699", detach: true })).toMatchObject({ ok: false, errors: [expect.stringContaining("can only follow a scale token")] })
    expect(propose({ ...accent, alias: "sg.token.base.color.neutral.200" })).toMatchObject({ ok: true })
    // Scale tokens keep their values: the base scale, and radius.lg, the root the radius steps derive from.
    expect(propose({ token: "sg.token.base.spacing.4", value: "18px" })).toMatchObject({ ok: true })
    expect(propose({ token: "sg.token.radius.lg", select: { "sg.config.axis.radius": "sg.config.radius.default" }, value: "12px" })).toMatchObject({ ok: true })
  })

  it("connects a component's tokens once it reads them: re-pointed within the scale, reviewed, never a value", () => {
    const width = "sg.token.component.accordion.border-width"
    const nova = { "sg.config.axis.style": "sg.config.style.nova" }
    const propose = (req: Obj, connected?: ReadonlySet<string>) => proposeFromCode({ tokenSets: sets, requests: [{ token: width, select: nova, ...req }], commit: COMMIT, author: "test", ...(connected ? { connected } : {}) })
    // Accordion reads its tokens (every component token it binds is mapped); without that knowledge it does not.
    expect(propose({ alias: "sg.token.base.border-width.2" })).toMatchObject({ ok: false, errors: [expect.stringContaining("doesn't read its tokens yet")] })
    const connected = connectedTokens(spec.documents)
    const r = propose({ alias: "sg.token.base.border-width.2" }, connected)
    if (!r.ok) throw new Error(r.errors.join("\n"))
    expect(reviewProposal(spec.documents, r.proposal)).toMatchObject({ ok: true, validation: [] })
    expect(propose({ value: "2px", detach: true }, connected)).toMatchObject({ ok: false, errors: [expect.stringContaining("can only follow a scale token")] })
    // A shared component token is connected only when every component binding it reads its tokens:
    // Accordion, Input and Input OTP read input.border-focus; with Input OTP's gap unmapped, Input OTP doesn't.
    expect(connected.has("sg.token.component.input.border-focus")).toBe(true)
    const unmapped = spec.documents.map((d) => {
      if (d.path !== "bindings/code/website.json") return d
      const b = JSON.parse(d.content) as Obj
      return { ...d, content: JSON.stringify({ ...b, tokens: (b.tokens as Obj[]).filter((m) => m.token !== "sg.token.component.otp.gap") }) }
    })
    const partly = connectedTokens(unmapped)
    expect(partly.has("sg.token.component.input.border-focus")).toBe(false)
    const shared = proposeFromCode({ tokenSets: sets, requests: [{ token: "sg.token.component.input.border-focus", select: nova, alias: "sg.token.semantic.ring" }], commit: COMMIT, author: "test", connected: partly })
    expect(shared).toMatchObject({ ok: false, errors: [expect.stringContaining("doesn't read its tokens yet")] })
  })

  it("keeps component tokens read-only: refused from code, surfaced from Figma, never approvable", () => {
    // In a copy where Bubble's code doesn't read its tinted background, Bubble doesn't read every token,
    // so its radius stays read-only.
    const trigger = "sg.token.component.bubble.radius"
    const documents = spec.documents.map((d) => {
      if (d.path !== "bindings/code/website.json") return d
      const b = JSON.parse(d.content) as Obj
      return { ...d, content: JSON.stringify({ ...b, tokens: (b.tokens as Obj[]).filter((m) => m.token !== "sg.token.component.bubble.tinted-bg") }) }
    })
    expect([connectedTokens(spec.documents).has(trigger), connectedTokens(documents).has(trigger)]).toEqual([true, false])
    const select = { "sg.config.axis.style": "sg.config.style.nova" }
    expect(proposeFromCode({ tokenSets: sets, requests: [{ token: trigger, select, alias: "sg.token.radius.lg" }], commit: COMMIT, author: "test" })).toMatchObject({ ok: false, errors: [expect.stringContaining("doesn't read its tokens yet")] })
    const s = clone(spec.baselineSnapshot) as Obj
    const b = bindingOf(trigger)
    const lg = bindingOf("sg.token.radius.lg")
    variable(s, b.collection, b.name).values.Nova = { alias: { collection: lg.collection, name: lg.name } }
    const p = detect(s)
    expect(p.changes).toEqual([])
    expect(p.surfaced).toMatchObject([{ kind: "unsupported", token: trigger, detail: expect.stringContaining("doesn't read its tokens yet") }])
    // A proposal from outside that names one anyway does not validate.
    const def = (tokens.get(trigger)!.values as Obj[]).find((x) => x.select["sg.config.axis.style"] === select["sg.config.axis.style"])!.value
    const set = sets.find((f) => JSON.parse(f.content).tokens.some((t: Obj) => t.id === trigger))!
    const forged = withId({ proposalVersion: "1", origin: { kind: "code", author: "x" }, baseline: { commit: COMMIT, tokenSets: { [set.path]: digestText(set.content) } }, changes: [{ token: trigger, tokenSet: set.path, select, before: def, after: { alias: "sg.token.radius.lg" } }], surfaced: [] })
    expect(reviewProposal(documents, forged)).toMatchObject({ ok: false, validation: [expect.stringContaining("doesn't read its tokens yet")] })
  })

  it("writes a re-pointed reference to Figma as an alias to the target's variable", () => {
    const def = (tokens.get(primaryToken)!.values as Obj[]).find((x) => Object.values(x.select).includes(LIGHT))!.value
    const target = (spec.figmaBinding.variables as Obj[]).find((v) => tokens.get(v.token)?.type === "color" && v.token !== def.alias && v.token !== primaryToken && v.reversibility === "reversible" && v.fidelity === "exact")!
    const r = proposeFromCode({ tokenSets: sets, requests: [{ token: primaryToken, select: { "sg.config.axis.color-mode": LIGHT }, alias: target.token }], commit: COMMIT, author: "test" })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    const types = new Map([...tokens].map(([id, t]) => [id, t.type as string]))
    const { updates } = figmaUpdates(r.proposal, spec.figmaBinding, spec.baselineSnapshot.collections, types)
    expect(updates.length).toBeGreaterThan(0)
    for (const u of updates) expect(u.value).toEqual({ alias: { collection: target.collection, name: target.name } })
  })

  it("maps the approved change to Figma writes, verifies them, and detects nothing afterwards", () => {
    const r = proposeFromCode({ tokenSets: sets, requests: [{ token: primitive, value: "oklch(0.6 0.1 30)" }], commit: COMMIT, author: "test" })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    const types = new Map([...tokens].map(([id, t]) => [id, t.type as string]))
    const { updates, surfaced } = figmaUpdates(r.proposal, spec.figmaBinding, spec.baselineSnapshot.collections, types)
    expect(surfaced).toEqual([])
    expect(updates).toHaveLength(1)
    const s = clone(spec.baselineSnapshot) as Obj
    expect(verifyFigmaUpdates(s as never, updates)).toHaveLength(1)
    variable(s, updates[0]!.collection, updates[0]!.name).values[updates[0]!.mode] = updates[0]!.value
    expect(verifyFigmaUpdates(s as never, updates)).toEqual([])
    const applied = applyProposal(sets, r.proposal)
    if (!applied.ok) throw new Error("apply failed")
    const after = sets.map((f) => applied.files.find((x) => x.path === f.path) ?? f)
    const again = detectFigmaChanges({ snapshot: s as never, baseline: spec.baselineSnapshot, binding: spec.figmaBinding, tokenSets: after, commit: COMMIT, file: "canonical" })
    expect([again.changes, again.surfaced]).toEqual([[], []])
  })
})

describe("untrusted proposals", () => {
  it("accepts a title and reason as part of the proposal, trimmed and within limits", () => {
    const base = detect(spec.baselineSnapshot)
    const { id: _, ...rest } = base
    void _
    const good = withId({ ...rest, intent: { title: "Rounder corners", why: "Softer look." } })
    expect(parseProposal(good, JSON.stringify(good))).toMatchObject({ ok: true })
    expect(good.id).not.toBe(base.id)
    for (const intent of [{ title: " padded ", why: "x" }, { title: "t", why: "" }, { title: "t", why: "w", extra: 1 }]) {
      const bad = withId({ ...rest, intent: intent as never })
      expect(parseProposal(bad, JSON.stringify(bad))).toMatchObject({ ok: false })
    }
    expect(intentOf({ title: "  Two\n lines ", why: " because " })).toEqual({ ok: true, intent: { title: "Two lines", why: "because" } })
    expect(intentOf({ title: "x" })).toMatchObject({ ok: false })
  })

  const p = (): Proposal => {
    const r = proposeFromCode({ tokenSets: sets, requests: [{ token: primitive, value: "oklch(0.6 0.1 30)" }], commit: COMMIT, author: "test" })
    if (!r.ok) throw new Error("propose failed")
    return r.proposal
  }

  it("reject a tampered id, unknown fields, bad paths and oversized input", () => {
    expect(parseProposal({ ...p(), id: `sha256:${"0".repeat(64)}` })).toEqual({ ok: false, errors: ["id does not match the proposal content"] })
    expect(parseProposal({ ...p(), extra: 1 })).toMatchObject({ ok: false, errors: ['proposal: unknown field "extra"'] })
    const bad = p()
    bad.changes[0]!.tokenSet = "../../etc/passwd"
    expect(parseProposal(bad)).toMatchObject({ ok: false })
    expect(parseProposal(p(), "x".repeat(3 * 1024 * 1024))).toMatchObject({ ok: false })
    expect(parseProposal(null)).toMatchObject({ ok: false })
  })
})

describe("undo", () => {
  it("reverting a committed change restores the token set and the stylesheet byte for byte", () => {
    const token = "sg.token.base.color.neutral.300"
    const s = clone(spec.baselineSnapshot) as Obj
    const b = bindingOf(token)
    const v = variable(s, b.collection, b.name)
    v.values[Object.keys(v.values)[0]!] = { color: { components: [Math.fround(0.4), Math.fround(0.6), Math.fround(0.9)], alpha: 1 } }
    const change = detect(s)
    expect(change.changes).toHaveLength(1)
    const r1 = reviewProposal(spec.documents, change)
    const css1 = writeGovernedCss(css, spec.codeBinding, spec.documents, r1.applied!)
    // The palette colour's own variable, and chart-1, which holds a copy of its value.
    expect(css1.edits.map((e) => `${e.selector} ${e.name}`)).toEqual([":root --chart-1", ".dark --chart-1", ":root --base-color-neutral-300"])
    const after = r1.applied!
    const undo = revertProposal({ proposal: change, tokenSets: tokenSetsOf(after), commit: COMMIT, author: "test" })
    if (!undo.ok) throw new Error(undo.errors.join("\n"))
    const r2 = reviewProposal(after, undo.proposal)
    expect(r2.ok).toBe(true)
    const css2 = writeGovernedCss(css1.css, spec.codeBinding, after, r2.applied!)
    expect(css2.css).toBe(css)
    const set = change.changes[0]!.tokenSet
    expect(r2.applied!.find((d) => d.path === `${set}`)!.content).toBe(spec.documents.find((d) => d.path === set)!.content)
    expect(revertProposal({ proposal: change, tokenSets: sets, commit: COMMIT, author: "test" })).toMatchObject({ ok: false })
  })

  it("records the change as an agreed Figma value, in agreement with the contracts, and the undo removes it", () => {
    const token = "sg.token.base.color.neutral.300"
    const s = clone(spec.baselineSnapshot) as Obj
    const b = bindingOf(token)
    const mode = Object.keys(variable(s, b.collection, b.name).values)[0]!
    const value = { color: { components: [Math.fround(0.4), Math.fround(0.6), Math.fround(0.9)], alpha: 1 } }
    variable(s, b.collection, b.name).values[mode] = value
    const change = detect(s)
    const types = new Map([...tokens].map(([id, t]) => [id, t.type as string]))
    const updates = (p: Proposal) => figmaUpdates(p, spec.figmaBinding, spec.baselineSnapshot.collections, types).updates
    const agreed = agreedAfter(spec.agreedValues, spec.captured, updates(change))
    expect(agreed.values).toEqual(expect.arrayContaining([...spec.agreedValues.values, { collection: b.collection, name: b.name, mode, value }]))
    expect(agreed.values).toHaveLength(spec.agreedValues.values.length + 1)
    expect(agreed.added).toEqual(spec.agreedValues.added)
    const after = reviewProposal(spec.documents, change).applied!
    const recorded = withAgreedValues(spec.captured.snapshot, spec.captured.sha256, agreed)
    const again = detectFigmaChanges({ snapshot: recorded, baseline: recorded, binding: spec.figmaBinding, tokenSets: tokenSetsOf(after), commit: COMMIT, file: "canonical" })
    expect([again.changes, again.surfaced]).toEqual([[], []])
    const undo = revertProposal({ proposal: change, tokenSets: tokenSetsOf(after), commit: COMMIT, author: "test" })
    if (!undo.ok) throw new Error(undo.errors.join("\n"))
    expect(agreedAfter(agreed, spec.captured, updates(undo.proposal))).toEqual(spec.agreedValues)
    expect(() => withAgreedValues(spec.captured.snapshot, "0".repeat(64), agreed)).toThrow(/another snapshot/)
    // Variables created in Figma after the capture join the recorded state; one that already exists is refused.
    expect(recorded.variables).toEqual(expect.arrayContaining(spec.agreedValues.added!.variables))
    const existing = { ...agreed, added: { rawExportSha256: "0".repeat(64), variables: [spec.captured.snapshot.variables[0]!] } }
    expect(() => withAgreedValues(spec.captured.snapshot, spec.captured.sha256, existing)).toThrow(/already exists/)
    // Columns reordered in Figma after the capture: the recorded state has the new order, its first column the default, and Studio keeps it.
    expect(agreed.columns).toEqual(spec.agreedValues.columns)
    const font = recorded.collections.find((c) => c.name === "Font")!
    expect([font.modes[0], font.defaultMode]).toEqual(["Geist", "Geist"])
    expect(spec.captured.snapshot.collections.find((c) => c.name === "Font")!.modes[0]).toBe("Inter")
    const missing = { ...agreed, columns: [{ collection: "Font", modes: ["Geist", "Inter"] }] }
    expect(() => withAgreedValues(spec.captured.snapshot, spec.captured.sha256, missing)).toThrow(/same columns/)
  })
})
