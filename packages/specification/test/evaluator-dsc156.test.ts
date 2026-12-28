import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"

// DSC-156 option A (founder decision, 2026-12-17): a group or peer variant whose condition is a custom
// variant with alternatives (`group-data-checked/x:`, `peer-data-active/x:`) compiles to an :is() list of
// group or peer compounds followed by the combinator. It is read as a disjunction of the existing
// group and peer readings. Expected values come from CSS semantics, compared with a control part that
// carries the plain utility.
const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const LTR = { dark: false, dir: "ltr" } as CodeState
const value = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const el = (tag: string, classes: string[], attrs: Record<string, string> = {}, children: ElementSpec[] = [], part?: string): ElementSpec => ({ ...(part ? { part } : {}), tag, classes, attrs, children })

const CLASSES = ["bg-primary", "bg-muted", "text-destructive", "group-data-checked/choice:bg-muted", "peer-data-active/menu-button:text-destructive", "hover:group-data-checked/choice:bg-primary"]
const load = (relations = true) => componentCode(repo, [CLASSES], undefined, { composition: true, relations })
type Code = Awaited<ReturnType<typeof load>>
const control = (code: Code, cls: string, prop: string) => value(code.elements(el("div", [], {}, [el("span", [cls], {}, [], "part.c")]), LTR), `part.c|${prop}`)
const read = (code: Code, tree: ElementSpec, prop: string) => value(code.elements(tree, LTR), `part.x|${prop}`)

describe("custom variants with alternatives in a named group (group-data-checked/…:)", () => {
  const x = el("span", ["bg-primary", "group-data-checked/choice:bg-muted"], {}, [], "part.x")
  const under = (attrs: Record<string, string>, cls = ["group/choice"]) => el("label", cls, attrs, [el("div", [], {}, [x])])

  it("applies under the named group in either alternative's state, and not otherwise", async () => {
    const code = await load()
    const [muted, primary] = [control(code, "bg-muted", "background-color"), control(code, "bg-primary", "background-color")]
    expect(read(code, under({ "data-state": "checked" }), "background-color")).toBe(muted)
    expect(read(code, under({ "data-checked": "" }), "background-color")).toBe(muted)
    expect(read(code, under({ "data-checked": "true" }), "background-color")).toBe(muted)
    // :not([data-checked="false"]), another state, another group name, or no group: no match.
    expect(read(code, under({ "data-checked": "false" }), "background-color")).toBe(primary)
    expect(read(code, under({ "data-state": "unchecked" }), "background-color")).toBe(primary)
    expect(read(code, under({ "data-state": "checked" }, ["group/other"]), "background-color")).toBe(primary)
    expect(read(code, el("label", [], { "data-state": "checked" }, [x]), "background-color")).toBe(primary)
  })

  it("is read without the relations opt-in too (a named group, as single-condition named groups are)", async () => {
    const code = await load(false)
    expect(read(code, under({ "data-checked": "" }), "background-color")).toBe(control(code, "bg-muted", "background-color"))
    expect(code.unsupportedSelectors.filter((s) => s.includes("group-data-checked"))).toEqual([])
  })
})

describe("custom variants with alternatives in a named peer (peer-data-active/…:)", () => {
  const plain = el("span", [], {}, [], "part.x")
  const y = el("span", ["peer-data-active/menu-button:text-destructive"], {}, [], "part.x")
  const item = (attrs: Record<string, string>, cls = ["peer/menu-button"]) => el("li", [], {}, [el("button", cls, attrs), y])

  it("applies after the named peer in either alternative's state, and not otherwise", async () => {
    const code = await load()
    const destructive = control(code, "text-destructive", "foreground-color")
    const inherited = read(code, el("li", [], {}, [plain]), "foreground-color")
    expect(read(code, item({ "data-state": "active" }), "foreground-color")).toBe(destructive)
    expect(read(code, item({ "data-active": "" }), "foreground-color")).toBe(destructive)
    expect(read(code, item({ "data-active": "false" }), "foreground-color")).toBe(inherited)
    expect(read(code, item({ "data-active": "" }, ["peer/menu-action"]), "foreground-color")).toBe(inherited)
    // A later sibling is not a peer of the element.
    expect(read(code, el("li", [], {}, [y, el("button", ["peer/menu-button"], { "data-active": "" })]), "foreground-color")).toBe(inherited)
    expect(code.unsupportedSelectors.filter((s) => s.includes("peer-data-active"))).toEqual([])
  })

  it("stays unsupported for peers without the relations opt-in, as single-condition peers do", async () => {
    const code = await load(false)
    expect(code.unsupportedSelectors.filter((s) => s.includes("peer-data-active"))).toHaveLength(1)
  })
})

describe("specificity", () => {
  it("adds none of its own (every alternative is inside :where()), so a later plain utility of the same specificity is not beaten by order alone", async () => {
    const code = await load()
    // hover:group-data-checked adds :hover (0,1,0) only: under hover it beats group-data-checked's rule.
    const tree = el("label", ["group/choice"], { "data-checked": "" }, [el("span", ["bg-muted", "group-data-checked/choice:bg-muted", "hover:group-data-checked/choice:bg-primary"], {}, [], "part.x")])
    expect(value(code.elements(tree, { ...LTR, hover: true } as CodeState), "part.x|background-color")).toBe(control(code, "bg-primary", "background-color"))
    expect(read(code, tree, "background-color")).toBe(control(code, "bg-muted", "background-color"))
  })
})
