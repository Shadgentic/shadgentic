import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { buildButtonParity, canonicalResolution, memoizedComparison, type ParityStats } from "../src/button-parity.ts"
import { loadButtonCode, type ButtonCode } from "../src/code/button-code.ts"
import type { CodeState } from "../src/code/cascade.ts"
import type { Evaluated } from "../src/code/values.ts"
import { loadButtonInputs } from "../src/parity-evidence.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const inputs = loadButtonInputs(root)
const code: ButtonCode = await loadButtonCode(join(root, "../.."))
const stats = (): ParityStats => ({ requests: 0, evaluations: 0, assignments: 0, comparisons: 0, uniqueComparisons: 0 })

describe("memoized Button code parity", () => {
  // Complete memoized and uncached reports are compared on the full enumeration by `button:report`
  // (a sequential CI step). Here the same code paths run on a reduced enumeration.
  // The reduced contract stays valid: prop conditions keep only enumerated values, and a binding
  // whose prop condition can no longer hold is dropped (it never wins in the reduced scope).
  // Button's prop atoms appear only at the top level or inside `all`.
  const keep: Record<string, string[]> = { "prop.variant": ["default", "outline"], "prop.size": ["default", "icon-sm"] }
  type Cond = { prop?: string; in?: unknown[]; all?: Cond[] }
  const restrict = (c: Cond): Cond | undefined => {
    if (c.all) {
      const all = c.all.map(restrict)
      return all.every(Boolean) ? { ...c, all: all as Cond[] } : undefined
    }
    if (!c.prop || !keep[c.prop]) return c
    const values = c.in!.filter((v) => keep[c.prop!]!.includes(v as string))
    return values.length ? { ...c, in: values } : undefined
  }
  const reduced = {
    ...inputs.button,
    props: inputs.button.props.map((p: { id: string; values?: string[] }) => (keep[p.id] ? { ...p, values: keep[p.id] } : p)),
    tokenBindings: inputs.button.tokenBindings.flatMap((b: { when?: Cond }) => {
      if (!b.when) return [b]
      const when = restrict(b.when)
      return when ? [{ ...b, when }] : []
    }),
  }

  it("produces the complete uncached reference report, byte for byte, and counts its reuse", () => {
    const s = stats()
    const memo = JSON.stringify(buildButtonParity({ ...inputs, button: reduced, code }, { stats: s }))
    expect(memo).toBe(JSON.stringify(buildButtonParity({ ...inputs, button: reduced, code }, { memoize: false })))
    expect(s).toMatchObject({ assignments: 6144, requests: 6144, comparisons: JSON.parse(memo).coverage.comparisons })
    expect(s.evaluations).toBeLessThan(s.requests)
    expect(s.uniqueComparisons).toBeLessThan(s.comparisons)
  })

  it("is independent of token-set order", () => {
    expect(JSON.stringify(buildButtonParity({ ...inputs, button: reduced, tokenSets: [...inputs.tokenSets].reverse(), code }))).toBe(JSON.stringify(buildButtonParity({ ...inputs, button: reduced, code })))
  })
})

describe("memoized CSS evaluation keys", () => {
  const base: CodeState = { dark: false, dir: "ltr", hover: false, focusVisible: false, pressed: false, disabled: false, invalid: false, expanded: false, hasPopup: false, iconStart: false, iconEnd: false, buttonGroup: false }
  const FLAGS = ["dark", "hover", "focusVisible", "pressed", "disabled", "invalid", "expanded", "hasPopup", "iconStart", "iconEnd"] as const
  const text = (m: Map<string, Evaluated | undefined>) => JSON.stringify([...m])

  it("equals the reference for every flag combination (simultaneous states, RTL, color mode, icon slots)", () => {
    const evaluator = code.evaluator()
    const variants = Object.keys(code.config.variants.variant!)
    const sizes = Object.keys(code.config.variants.size!)
    let checked = 0
    for (const [variant, size] of [[variants[0]!, sizes[0]!], ["outline", "icon-sm"], ["destructive", "lg"], ["link", "xs"]] as const) {
      for (let mask = 0; mask < 1 << FLAGS.length; mask++) {
        for (const dir of ["ltr", "rtl"] as const) {
          const state: CodeState = { ...base, dir }
          FLAGS.forEach((f, i) => ((state as unknown as Record<string, boolean>)[f] = Boolean(mask & (1 << i))))
          expect(text(evaluator.properties(variant, size, state))).toBe(text(code.properties(variant, size, state)))
          checked++
        }
      }
    }
    expect(checked).toBe(4 * 1024 * 2)
  })

  it("keeps states apart whose CSS differs: direction, color mode, icon slots and cascade precedence", () => {
    const evaluator = code.evaluator()
    const differ = (variant: string, size: string, a: Partial<CodeState>, b: Partial<CodeState>) => {
      const x = evaluator.properties(variant, size, { ...base, ...a })
      const y = evaluator.properties(variant, size, { ...base, ...b })
      expect(text(x)).toBe(text(code.properties(variant, size, { ...base, ...a })))
      expect(text(y)).toBe(text(code.properties(variant, size, { ...base, ...b })))
      return text(x) !== text(y)
    }
    expect(differ("default", "default", { dark: false }, { dark: true })).toBe(true)
    expect(differ("default", "default", { iconStart: false }, { iconStart: true })).toBe(true)
    expect(differ("outline", "default", { hover: true }, { hover: true, disabled: true })).toBe(true)
    // Logical icon padding (ps-/pe-, B1 resolved) gives the same values in both directions; the
    // memoized evaluator agrees with the direct one either way.
    const sizes = Object.keys(code.config.variants.size!)
    expect(sizes.some((s) => differ("default", s, { dir: "ltr", iconStart: true }, { dir: "rtl", iconStart: true }))).toBe(false)
  })
})

describe("memoized comparisons", () => {
  it("keep equal values with different dependencies distinct", () => {
    const { resolvers, closure } = canonicalResolution(inputs.configuration, inputs.tokenSets)
    const tokenOfCss = new Map((inputs.codeBinding.tokens as { token: string; transform: { params: { name: string } } }[]).map((m) => [m.transform.params.name, m.token]))
    const compare = memoizedComparison({ resolvers, closure, tokenOfCss })
    const winner = { part: "part.root", property: "background-color", priority: 0, token: "sg.token.semantic.primary" }
    const r = resolvers.light("sg.token.semantic.primary")
    if (r.status !== "resolved" || r.value.type !== "color") throw new Error("primary does not resolve")
    const value = { kind: "color" as const, color: r.value.color }
    const byReference: Evaluated = { value, refs: ["--primary"], ops: [] }
    const raw: Evaluated = { value, refs: [], ops: [] }
    const a = compare(winner, byReference, "light", "background-color", undefined)
    const b = compare(winner, raw, "light", "background-color", undefined)
    expect(a?.value).toBe(b?.value)
    expect([a?.dependency, b?.dependency]).toEqual(["match-by-reference", "unbound-raw"])
    expect(compare(winner, byReference, "light", "background-color", undefined)).toBe(a)
  })
})
