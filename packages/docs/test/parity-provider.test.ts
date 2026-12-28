import { EVIDENCE_REGISTRY, evidenceRegistry, parityProvider } from "@shadgentic/specification/parity-evidence"
import { describe, expect, it } from "vitest"
import { generateDocs, parityPairs, type ParityProvider } from "../src/index.ts"
import { fixture, publishAll, root, specification } from "./support.ts"

const COMPONENT = "sg.component.fixture-button"
const report = (binding: string) => ({ reportVersion: 1, scope: `Synthetic parity for ${binding}.`, coverage: { comparisons: 2 }, value: { "match-by-value": 2 }, dependency: { "match-by-reference": 2 }, issues: [] })

/** A provider for the fixture Button that records every evaluation. */
function counting(supported = ["sg.binding.code.fixture-react", "sg.binding.figma.fixture-library"]) {
  const calls: string[] = []
  const provider: ParityProvider = {
    supports: (c, b) => c === COMPONENT && supported.includes(b),
    evaluate: (c, b) => (calls.push(`${c} ${b}`), report(b)),
  }
  return { provider, calls }
}
const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}

describe("publication-aware parity (synthetic)", () => {
  it("evaluates nothing when no component is authorized", () => {
    const { provider, calls } = counting()
    const r = ok(generateDocs(fixture(), { parity: provider }))
    expect(calls).toEqual([])
    expect(r.dataset.parity).toEqual([])
  })

  it("evaluates every required authorized pair exactly once, matching up-front evidence byte for byte", () => {
    const { provider, calls } = counting()
    const lazy = ok(generateDocs(fixture(publishAll()), { parity: provider }))
    expect(calls.sort()).toEqual([`${COMPONENT} sg.binding.code.fixture-react`, `${COMPONENT} sg.binding.figma.fixture-library`])
    const eager = ok(generateDocs(fixture(publishAll()), { parity: ["sg.binding.code.fixture-react", "sg.binding.figma.fixture-library"].map((binding) => ({ component: COMPONENT, binding, report: report(binding) })) }))
    expect(lazy.files).toEqual(eager.files)
    expect(lazy.dataset.parity).toHaveLength(2)
  })

  it("skips pairs whose binding is not authorized, and pairs without an engine", () => {
    const partial = counting()
    ok(generateDocs(fixture(publishAll(["binding-figma"])), { parity: partial.provider }))
    expect(partial.calls).toEqual([`${COMPONENT} sg.binding.code.fixture-react`])
    const codeOnly = counting(["sg.binding.code.fixture-react"])
    expect(ok(generateDocs(fixture(publishAll()), { parity: codeOnly.provider })).dataset.parity.map((p) => p.binding)).toEqual(["sg.binding.code.fixture-react"])
  })

  it("fails when required evidence cannot be evaluated", () => {
    const provider: ParityProvider = { supports: () => true, evaluate: () => { throw new Error("engine unavailable") } }
    const r = generateDocs(fixture(publishAll()), { parity: provider })
    expect(r.ok ? [] : r.errors[0]).toMatch(/Parity evaluation failed for sg\.component\.fixture-button and .*: engine unavailable/)
  })

  it("still validates unauthorized documents fully", () => {
    const { provider, calls } = counting()
    const r = generateDocs(fixture((n, d) => n === "button" && (d.tokenBindings[0].token = "sg.token.missing")), { parity: provider })
    expect(r.ok).toBe(false)
    expect(calls).toEqual([])
  })
})

describe("evidence cache switches", () => {
  it("are disabled by --no-cache or SHADGENTIC_NO_CACHE=1, and enabled otherwise", async () => {
    const { cacheDisabled } = await import("../scripts/inputs.ts")
    const saved = process.env.SHADGENTIC_NO_CACHE
    delete process.env.SHADGENTIC_NO_CACHE
    expect(cacheDisabled(["node", "generate.ts"])).toBe(false)
    expect(cacheDisabled(["node", "generate.ts", "--no-cache"])).toBe(true)
    process.env.SHADGENTIC_NO_CACHE = "1"
    expect(cacheDisabled(["node", "generate.ts"])).toBe(true)
    if (saved === undefined) delete process.env.SHADGENTIC_NO_CACHE
    else process.env.SHADGENTIC_NO_CACHE = saved
  })

  it("take an optional storage budget in whole MiB", async () => {
    const { cacheBudget } = await import("../scripts/inputs.ts")
    expect(cacheBudget({})).toEqual({})
    expect(cacheBudget({ SHADGENTIC_EVIDENCE_CACHE_MB: "16" })).toEqual({ budgetBytes: 16 * 1024 * 1024 })
    for (const bad of ["-1", "1.5", "lots"]) expect(() => cacheBudget({ SHADGENTIC_EVIDENCE_CACHE_MB: bad })).toThrow(/whole number of MiB/)
  })
})

describe("publication-aware parity (real specification)", () => {
  const spec = `${root}/../specification`
  // One provider and one count of key and engine calls, carried through sequential tests (as the
  // evidence cache tests do): each test does one expensive step, so none adds up the engine pass
  // and three generations. Order matters; later tests use the state the earlier ones prepared.
  const inputs = specification()
  const prepared: string[] = []
  // The real registry, with every adapter's key and engine calls counted.
  const registry = evidenceRegistry(EVIDENCE_REGISTRY.adapters.map((a) => ({ ...a, key: (c, t) => (prepared.push(`key ${a.binding}`), a.key(c, t)), evaluate: (c) => (prepared.push(`evaluate ${a.binding}`), a.evaluate(c)) })))
  const real = parityProvider(spec, { registry })
  const calls: string[] = []
  const provider: ParityProvider = { supports: real.supports, evaluate: (c, b) => (calls.push(b), real.evaluate(c, b)) }
  const internalPairs = () => parityPairs(inputs, { audience: "internal", supports: real.supports })
  const evaluated = (adapters: typeof EVIDENCE_REGISTRY.adapters) => adapters.map((a) => `evaluate ${a.binding}`).sort()
  let internal: Extract<ReturnType<typeof generateDocs>, { ok: true }>

  it("prepares the same pairs for public output as for internal output", () => {
    // Every document is published (OI-004 resolved): the public site shows every pair's parity.
    expect(parityPairs(inputs, { audience: "public", supports: real.supports })).toEqual(internalPairs())
  })

  // One test per registered pair (as the evidence cache tests do, PR #53), so no test adds up every
  // engine run; each prepares only its own pair: one engine run and no key work.
  for (const a of EVIDENCE_REGISTRY.adapters) {
    it(`prepares ${a.component} and ${a.binding} with one engine run and no key work`, async () => {
      const before = prepared.length
      await real.prepare(internalPairs().filter((p) => p.component === a.component && p.binding === a.binding))
      expect(prepared.slice(before)).toEqual([`evaluate ${a.binding}`])
    })
  }

  it("prepares every internal pair: one engine run each and no key work, none repeated", async () => {
    await real.prepare(internalPairs())
    // Every registered pair is internal output: one engine run each, and no key work without a cache.
    expect([...prepared].sort()).toEqual(evaluated(EVIDENCE_REGISTRY.adapters))
  })

  it("evaluates every registered pair for internal output", () => {
    internal = ok(generateDocs(inputs, { audience: "internal", parity: provider }))
    expect([...calls].sort()).toEqual(EVIDENCE_REGISTRY.adapters.map((a) => a.binding).sort())
  })

  it("produces internal output identical to eager evidence", () => {
    // Up-front evidence from the same prepared reports: the engines run once for both paths.
    const evidence = internalPairs().map((p) => ({ ...p, report: real.evaluate(p.component, p.binding) }))
    const eager = ok(generateDocs(inputs, { audience: "internal", parity: evidence }))
    // Only the provider knows the registry: a bound pair with no adapter (Direction's code binding, a
    // provider with no visual properties; the patterns' Figma bindings, whose evidence is
    // compositional, ADR S6-97) is "unsupported" there and "absent" in the eager path. Apart
    // from that status and the dataset digest it changes, the outputs are identical.
    const unsupported = internal.dataset.evidence.filter((e) => e.availability === "unsupported")
    expect(unsupported.map((e) => `${e.component} ${e.binding}`)).toEqual([
      "sg.component.direction sg.binding.code.website",
      "sg.pattern.ai.chain-of-thought sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.chat sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.checkpoint sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.confirmation sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.context sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.file-tree sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.inline-citation sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.message sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.model-selector sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.plan sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.prompt-input sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.queue sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.reasoning sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.sources sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.stack-trace sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.subagent sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.suggestion sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.task sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.terminal sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.test-results sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.ai.tool sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.data-table sg.binding.figma.shadgentic-library-patterns",
      "sg.pattern.date-picker sg.binding.figma.shadgentic-library-patterns",
    ])
    expect(unsupported.every((e) => !real.supports(e.component, e.binding))).toBe(true)
    const asEager = (files: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(files).map(([k, v]) => [
          k,
          typeof v !== "string"
            ? v
            : v
                .replaceAll('"availability": "unsupported"', '"availability": "absent"')
                .replaceAll('"reason": "no evidence adapter is registered for this component and binding"', '"reason": "no static evidence was provided"')
                .replace(/"datasetDigest": "sha256:[0-9a-f]{64}"/, '"datasetDigest": ""'),
        ]),
      )
    expect(asEager(internal.files)).toEqual(asEager(eager.files))
    expect([...prepared].sort()).toEqual(evaluated(EVIDENCE_REGISTRY.adapters))
  })
})

describe("evidence availability", () => {
  const FIGMA = "sg.binding.figma.fixture-library"
  const CODE = "sg.binding.code.fixture-react"
  const status = (r: ReturnType<typeof ok>) => Object.fromEntries(r.dataset.evidence.map((e) => [e.binding, e.availability]))

  it("is explicit for every included pair: available, unsupported, never a synthesized report", () => {
    const { provider } = counting([CODE])
    const r = ok(generateDocs(fixture(publishAll()), { parity: provider }))
    expect(status(r)).toEqual({ [CODE]: "available", [FIGMA]: "unsupported" })
    expect(r.dataset.parity.map((p) => p.binding)).toEqual([CODE])
    expect(r.dataset.evidence.find((e) => e.binding === FIGMA)!.reason).toMatch(/no evidence adapter/)
  })

  it("is absent when evidence given up front lacks the pair, and incomplete for partial snapshots", () => {
    const incomplete = { ...report(FIGMA), reportVersion: 2, observationScope: { scopeVersion: 1, dimensions: [{ kind: "prop", id: "prop.variant", classification: "observed" }], coverage: { complete: false, incomplete: ["Button: 1 variant(s) missing from the snapshot"] } } }
    const r = ok(generateDocs(fixture(publishAll()), { parity: [{ component: COMPONENT, binding: FIGMA, report: incomplete }] }))
    expect(status(r)).toEqual({ [CODE]: "absent", [FIGMA]: "incomplete" })
    expect(r.dataset.evidence.find((e) => e.binding === FIGMA)!.reason).toBe("Button: 1 variant(s) missing from the snapshot")
    expect(r.dataset.parity.find((p) => p.binding === FIGMA)!.observation).toEqual({ complete: false, dimensions: [{ kind: "prop", id: "prop.variant", classification: "observed" }] })
  })

  it("is incomplete when only representative values were checked, and summarizes them without values", () => {
    const sample = { ...report(CODE), coverage: { assignments: 2, comparisons: 0 }, value: {}, representative: { coverage: "representative", values: [{ ratio: "16 / 9", value: 1.78, status: "match" }, { ratio: "2.35", value: 2.35, status: "match" }] } }
    const r = ok(generateDocs(fixture(publishAll()), { parity: [{ component: COMPONENT, binding: CODE, report: sample }] }))
    expect(status(r)[CODE]).toBe("incomplete")
    expect(r.dataset.evidence.find((e) => e.binding === CODE)!.reason).toMatch(/representative/)
    const summary = r.dataset.parity.find((p) => p.binding === CODE)!
    expect(summary.representative).toEqual({ coverage: "representative", results: { match: 2 } })
    expect(JSON.stringify(summary)).not.toContain("2.35")
  })

  it("lists nothing for unauthorized output", () => {
    const { provider, calls } = counting()
    const r = ok(generateDocs(fixture(), { parity: provider }))
    expect(r.dataset.evidence).toEqual([])
    expect(calls).toEqual([])
  })
})
