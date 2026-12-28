import { describe, expect, it } from "vitest"
import { parseStrictJson, type JsonValue } from "@shadgentic/contracts"
import {
  buildMappingIndex,
  forward,
  reconstruct,
  type Fact,
  type IndexEntry,
  type MappingIndex,
  type Reconstruction,
  type ReconstructionContext,
} from "../src/index.ts"
import { FIXTURES, loadCase } from "./helpers.ts"

type Obj = { [k: string]: JsonValue }
type Value = string | boolean | number
const inputs = loadCase(`${FIXTURES}valid/bindings`).inputs
const docs = inputs.map((i) => (parseStrictJson(i.content) as { ok: true; value: Obj }).value)
const indexFor = (owner: string): MappingIndex => {
  const r = buildMappingIndex(inputs, { owner, audience: "internal" })
  if (!r.ok) throw new Error(r.reasons.join("; "))
  return r.index
}
const index = indexFor("shadgentic:sg")
const ctx: ReconstructionContext = {
  components: new Map(docs.filter((d) => d.kind === "component" || d.kind === "subcomponent").map((d) => [d.id as string, d])),
  tokens: new Map(docs.filter((d) => d.kind === "token-set").flatMap((d) => (d.tokens as Obj[]).map((t) => [t.id as string, t] as const))),
  platformOnly: index.platformOnly,
}
const axes = new Map(
  docs.filter((d) => d.kind === "configuration").flatMap((d) => (d.axes as Obj[]).map((a) => [a.id as string, (a.values as Obj[]).map((v) => v.id as Value)] as const)),
)
const entry = (platformName: string, binding = "sg.binding.figma.fixture-library") =>
  index.entries.find((e) => e.platformName === platformName && e.binding === binding)!

/** Domains of the canonical members an entry involves, for exhaustive round trips. */
function domains(e: IndexEntry): Map<string, Value[]> | undefined {
  const out = new Map<string, Value[]>()
  for (const ref of e.refs) {
    if (!ref.includes("#")) return undefined // token entries
    const [contract, member] = [ref.slice(0, ref.indexOf("#")), ref.slice(ref.indexOf("#") + 1)]
    const c = ctx.components!.get(contract)!
    if (member.startsWith("sg.config.")) out.set(ref, axes.get(member)!)
    else if (member.startsWith("prop.")) {
      const p = (c.props as Obj[]).find((x) => x.id === member)!
      if (p.type === "content") return undefined
      out.set(ref, p.type === "boolean" ? [true, false] : (p.values as Value[]))
    } else if (member.startsWith("state.")) {
      const s = (c.states as Obj[]).find((x) => x.id === member)!
      const from = s.derivedFrom as Obj | undefined
      if (from) {
        const p = (c.props as Obj[]).find((x) => x.id === from.prop)!
        out.set(`${contract}#${from.prop as string}`, p.type === "boolean" ? [true, false] : (p.values as Value[]))
      } else out.set(ref, [true, false])
    } else if (member.startsWith("part.")) {
      const target = e.target as Obj
      out.set(ref, "partComponent" in target ? ((c.parts as Obj[]).find((x) => x.id === member)!.accepts as Value[]) : [true, false])
    }
  }
  return out
}

function* assignments(d: Map<string, Value[]>): Generator<Map<string, Value>> {
  const keys = [...d.keys()]
  const walk = function* (i: number, acc: Map<string, Value>): Generator<Map<string, Value>> {
    if (i === keys.length) return yield new Map(acc)
    for (const v of d.get(keys[i]!)!) yield* walk(i + 1, new Map(acc).set(keys[i]!, v))
  }
  yield* walk(0, new Map())
}

const consistent = (facts: Fact[], a: Map<string, Value>) => facts.every((f) => !a.has(f.ref) || f.values.includes(a.get(f.ref)!))
const factsOf = (r: Reconstruction): Fact[] => (r.status === "determined" || r.status === "partial" ? r.facts : [])

describe("round trips over every assignment", () => {
  for (const owner of ["shadgentic:sg", "organization:acme"]) {
    const ownerIndex = indexFor(owner)
    for (const e of ownerIndex.entries) {
      const d = domains(e)
      if (!d) continue
      it(`${owner} ${e.binding} ${e.platformName} [${e.refs.join(", ")}]: sound, complete by class, unknown never false`, () => {
        let checked = 0
        for (const a of assignments(d)) {
          const f = forward(e, a, { ...ctx, platformOnly: ownerIndex.platformOnly })
          if (f.status !== "value") continue
          const r = reconstruct(e, f.observation, { ...ctx, platformOnly: ownerIndex.platformOnly })
          checked++
          // Soundness: nothing contradicts the truth.
          if (r.status === "ambiguous") expect(r.candidates.some((c) => consistent(c, a))).toBe(true)
          else expect(consistent(factsOf(r), a), JSON.stringify({ a: [...a], r })).toBe(true)
          // Unknown never becomes a fact, and is never reported as false.
          if (r.status === "partial" || r.status === "ambiguous") {
            const known = new Set((r.status === "partial" ? r.facts : r.candidates.flat()).map((x) => x.ref))
            for (const u of r.unknown) expect(known.has(u)).toBe(false)
          }
          // Completeness by declared reversibility.
          if (e.reversibility === "reversible") {
            expect(r.status).toBe("determined")
            for (const ref of d.keys()) {
              const fact = factsOf(r).find((x) => x.ref === ref)
              if (fact) expect(fact.values).toEqual([a.get(ref)])
            }
          } else {
            expect(["determined", "partial", "ambiguous", "unknown"]).toContain(r.status)
          }
        }
        expect(checked).toBeGreaterThan(0)
      })
    }
  }
})

describe("reconstruction semantics", () => {
  const state = entry("state")

  const sorted = (r: Reconstruction) =>
    r.status === "determined" || r.status === "partial" ? { ...r, facts: [...r.facts].sort((a, b) => (a.ref < b.ref ? -1 : 1)) } : r

  it("state rest: every target state is inactive", () => {
    const r = sorted(reconstruct(state, { value: "enabled" }, ctx))
    expect(r).toEqual({
      status: "determined",
      facts: [
        { ref: "sg.component.fixture-button#prop.disabled", values: [false] },
        { ref: "sg.component.fixture-button#state.focus-visible", values: [false] },
        { ref: "sg.component.fixture-button#state.hover", values: [false] },
      ],
    })
  })

  it("state hover: higher-precedence states are inactive, nothing else is assumed", () => {
    // hover is lowest in precedence, so every other target state is known to be inactive.
    const r = sorted(reconstruct(state, { value: "hover" }, ctx))
    expect(r).toEqual({
      status: "determined",
      facts: [
        { ref: "sg.component.fixture-button#prop.disabled", values: [false] },
        { ref: "sg.component.fixture-button#state.focus-visible", values: [false] },
        { ref: "sg.component.fixture-button#state.hover", values: [true] },
      ],
    })
  })

  it("state disabled: only the winner is known; lower-precedence states stay unknown, not false", () => {
    const r = reconstruct(state, { value: "disabled" }, ctx)
    expect(r).toEqual({
      status: "partial",
      facts: [{ ref: "sg.component.fixture-button#prop.disabled", values: [true] }],
      unknown: ["sg.component.fixture-button#state.focus-visible", "sg.component.fixture-button#state.hover"],
    })
  })

  it("platform-only simulation is unknown, never reconstructed as another state", () => {
    expect(reconstruct(state, { value: "active" }, ctx)).toEqual({ status: "unknown", reason: "platform-only" })
  })

  it("rejects observations outside the declared type or domain", () => {
    expect(reconstruct(state, { value: "pressed" }, ctx)).toEqual({ status: "rejected", reason: "invalid-observation" })
    expect(reconstruct(entry("Icon Start"), { value: "yes" }, ctx)).toEqual({ status: "rejected", reason: "invalid-observation" })
    expect(reconstruct(entry("variant", "sg.binding.code.fixture-react"), { value: "ghost" }, ctx)).toEqual({
      status: "rejected",
      reason: "invalid-observation",
    })
  })

  it("returns unknown when required context is missing", () => {
    expect(reconstruct(state, { value: "hover" }, {})).toEqual({ status: "unknown", reason: "missing-context" })
    expect(reconstruct(entry("variant", "sg.binding.code.fixture-react"), { value: "outline" }, {})).toEqual({
      status: "unknown",
      reason: "missing-context",
    })
  })

  it("attaches applicability for conditional mappings instead of assuming it", () => {
    const r = reconstruct(entry("Icon Start"), { value: true }, ctx)
    expect(r).toMatchObject({ status: "determined", applicability: { prop: "prop.size", in: ["default"] } })
  })

  it("one-to-many: either platform value reconstructs the same canonical value", () => {
    const size = entry("size")
    expect(reconstruct(size, { value: "icon-lg" }, ctx)).toEqual({
      status: "determined",
      facts: [{ ref: "sg.component.fixture-button#prop.size", values: ["icon"] }],
    })
  })

  it("many-to-one: reconstruction is ambiguous, never a guess", () => {
    const merged: IndexEntry = { ...entry("variant"), values: [{ canonical: ["default", "outline"], platform: ["solid"] }, { canonical: ["link"], platform: ["link"] }] }
    expect(reconstruct({ ...merged, platformProperty: { type: "VARIANT", options: ["solid", "link"] } }, { value: "solid" }, ctx)).toEqual({
      status: "ambiguous",
      candidates: [
        [{ ref: "sg.component.fixture-button#prop.variant", values: ["default"] }],
        [{ ref: "sg.component.fixture-button#prop.variant", values: ["outline"] }],
      ],
      unknown: [],
    })
  })

  it("content samples are not specification", () => {
    expect(reconstruct(entry("Label"), { value: "Get started" }, ctx)).toEqual({ status: "unknown", reason: "content-not-specified" })
  })

  describe("contextual: alpha-as-opacity", () => {
    const alpha = index.entries.find((e) => (e.transform as Obj).name === "alpha-as-opacity")!
    const observed = forward(alpha, new Map(), ctx)
    const observation = observed.status === "value" ? observed.observation : { base: "", opacity: -1 }

    it("is determined with the token graph", () => {
      expect(observed.status).toBe("value")
      const r = reconstruct(alpha, observation, ctx)
      expect(r).toEqual({ status: "determined", facts: [{ ref: alpha.refs[0], values: [true] }] })
    })

    it("is unknown without the token graph", () => {
      expect(reconstruct(alpha, observation, { components: ctx.components })).toEqual({
        status: "unknown",
        reason: "missing-context",
      })
    })

    it("stays ambiguous when the context admits several reconstructions", () => {
      const twin = { ...(ctx.tokens!.get(alpha.refs[0]!) as Obj), id: "sg.token.component.fixture-button.bg.twin" }
      const tokens = new Map([...ctx.tokens!, [twin.id as string, twin]])
      const r = reconstruct(alpha, observation, { ...ctx, tokens })
      expect(r.status).toBe("ambiguous")
    })

    it("is unknown when no token matches", () => {
      expect(reconstruct(alpha, { base: "sg.token.base.gray-900", opacity: 0.33 }, ctx)).toEqual({ status: "unknown", reason: "no-match" })
    })
  })

  it("lossy derived CSS is unknown", () => {
    const derived = index.entries.find((e) => (e.transform as Obj).name === "css-derived")!
    expect(reconstruct(derived, { value: "anything" }, ctx)).toEqual({ status: "unknown", reason: "lossy-derivation" })
  })
})
