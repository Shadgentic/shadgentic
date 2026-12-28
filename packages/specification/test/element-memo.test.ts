import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"

// The post-selector element memo (OI-020, ADR S6-82): one test per input of the element step. Each
// evaluates two trees that differ only in that input through one memoized evaluator (so the second
// would reuse the first's entry if the key missed the input) and requires both results to equal the
// reference evaluator, which has no element memo.
const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const LTR = { dark: false, dir: "ltr" } as CodeState
const LISTS = [
  ["text-red-500"], ["text-blue-500"], ["h-(--x)"], ["[--x:4px]"], ["[--x:8px]"], ["bg-background"], ["pl-2"], ["[&>svg]:size-4"], ["[&>svg]:size-6"],
  ["placeholder:text-red-500"], ["after:border", "after:border-red-500"], ["data-[x]:bg-red-500"], ["p-2"], ["p-4"], ["focus:bg-accent"],
]
const one = (child: ElementSpec, parent: Partial<ElementSpec> = {}): ElementSpec => ({ tag: "div", classes: [], ...parent, children: [{ tag: "div", classes: [], ...parent, part: "part.parent", children: [child] }] })

describe("element memo: each key input prevents reuse", async () => {
  const code = await componentCode(repo, LISTS, undefined, { composition: true })
  const pairs: [string, ElementSpec, ElementSpec, CodeState?, CodeState?][] = [
    ["an ancestor's applicable rules (inherited color)", one({ part: "part.c", tag: "span", classes: [] }, { classes: ["text-red-500"] }), one({ part: "part.c", tag: "span", classes: [] }, { classes: ["text-blue-500"] })],
    ["an ancestor's rules defining a custom property", one({ part: "part.c", tag: "div", classes: ["h-(--x)"] }, { classes: ["[--x:4px]"] }), one({ part: "part.c", tag: "div", classes: ["h-(--x)"] }, { classes: ["[--x:8px]"] })],
    ["an ancestor's inline style (custom property)", one({ part: "part.c", tag: "div", classes: ["h-(--x)"] }, { style: { "--x": "4px" } }), one({ part: "part.c", tag: "div", classes: ["h-(--x)"] }, { style: { "--x": "8px" } })],
    ["the element's own inline style", one({ part: "part.c", tag: "div", classes: ["h-(--x)"], style: { "--x": "4px" } }), one({ part: "part.c", tag: "div", classes: ["h-(--x)"], style: { "--x": "8px" } })],
    ["the element's own applicable rules (an attribute condition)", one({ part: "part.c", tag: "div", classes: ["data-[x]:bg-red-500"], attrs: { "data-x": "" } }), one({ part: "part.c", tag: "div", classes: ["data-[x]:bg-red-500"] })],
    ["the element's own applicable rules (focus)", one({ part: "part.c", tag: "div", classes: ["focus:bg-accent"], focused: true }), one({ part: "part.c", tag: "div", classes: ["focus:bg-accent"] })],
    ["the declarations' cascade (a different rule)", one({ part: "part.c", tag: "div", classes: ["p-2"] }), one({ part: "part.c", tag: "div", classes: ["p-4"] })],
    ["the parent's svg-child rules", one({ part: "part.c", tag: "svg", classes: [] }, { classes: ["[&>svg]:size-4"] }), one({ part: "part.c", tag: "svg", classes: [] }, { classes: ["[&>svg]:size-6"] })],
    ["the element's tag", one({ part: "part.c", tag: "svg", classes: [] }, { classes: ["[&>svg]:size-4"] }), one({ part: "part.c", tag: "span", classes: [] }, { classes: ["[&>svg]:size-4"] })],
    ["the element's part", one({ part: "part.c", tag: "div", classes: ["p-2"] }), one({ part: "part.d", tag: "div", classes: ["p-2"] })],
    ["the element's pseudo-element parts", one({ part: "part.c", tag: "input", classes: ["placeholder:text-red-500"], pseudo: { placeholder: "part.p" } }), one({ part: "part.c", tag: "input", classes: ["placeholder:text-red-500"] })],
    ["the element's borderFrom", one({ part: "part.c", tag: "div", classes: ["after:border", "after:border-red-500"], borderFrom: "after" }), one({ part: "part.c", tag: "div", classes: ["after:border", "after:border-red-500"] })],
    ["the color mode", one({ part: "part.c", tag: "div", classes: ["bg-background"] }), one({ part: "part.c", tag: "div", classes: ["bg-background"] }), LTR, { dark: true, dir: "ltr" } as CodeState],
    ["the direction", one({ part: "part.c", tag: "div", classes: ["pl-2"] }), one({ part: "part.c", tag: "div", classes: ["pl-2"] }), LTR, { dark: false, dir: "rtl" } as CodeState],
  ]
  it.each(pairs)("%s", (_, a, b, sa = LTR, sb = LTR) => {
    const e = code.elementsEvaluator()
    const ra = e.elements(a, sa)
    const rb = e.elements(b, sb)
    expect([...ra]).toEqual([...code.elements(a, sa)])
    expect([...rb]).toEqual([...code.elements(b, sb)])
    // The case is meaningful: the reference values differ.
    expect(JSON.stringify([...code.elements(a, sa)])).not.toBe(JSON.stringify([...code.elements(b, sb)]))
  })

  it("reuses an entry across trees with the same element inputs, counts it, and keeps the reference evaluator memo-free", () => {
    const stats = { requests: 0, evaluations: 0 }
    const e = code.elementsEvaluator(stats)
    // A shared root and first child; the second child differs, so the tree misses and the first two elements are reused.
    const tree = (cls: string) => ({ tag: "div", classes: [], children: [{ part: "part.a", tag: "div", classes: ["p-2"] }, { part: "part.b", tag: "div", classes: [cls] }] }) as ElementSpec
    e.elements(tree("p-2"), LTR)
    e.elements(tree("p-4"), LTR)
    expect([stats.requests, stats.evaluations, (stats as Record<string, number>).elementRequests, (stats as Record<string, number>).elementEvaluations]).toEqual([2, 2, 6, 4])
    expect([...e.elements(tree("p-4"), LTR)]).toEqual([...code.elements(tree("p-4"), LTR)])
  })
})
