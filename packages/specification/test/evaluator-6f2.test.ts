import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { createCascade, type CodeState, type ElementContext } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { parseCompiled } from "../src/code/tailwind.ts"

// Shared evaluator capabilities for Step 6f-2 (Code Block), on real Tailwind compilation of synthetic
// class lists. Expected values come from CSS semantics: each case compares a part with a control part
// that carries the plain utility, never with the evaluator's own output for the same selector.
const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const LTR = { dark: false, dir: "ltr" } as CodeState
const DARK = { dark: true, dir: "ltr" } as CodeState
const value = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** A part that sets no background: the reading of an absent background (transparent). */
const bareBackground = () => componentCode(repo, [["bg-primary"]], undefined, { composition: true }).then((c) => value(c.elements({ tag: "div", classes: [], children: [{ part: "part.c", tag: "span", classes: [] }] }, LTR), "part.c|background-color"))

const el = (tag: string, classes: string[], attrs: Record<string, string> = {}, children: ElementSpec[] = [], part?: string, extra: Partial<ElementSpec> = {}): ElementSpec => ({ ...(part ? { part } : {}), tag, classes, attrs, children, ...extra })

describe("ancestor attributes (in-data-*)", () => {
  const T = ["in-data-numbered:bg-muted", "in-data-[size=sm]:text-destructive", "bg-muted", "text-destructive", "in-data-numbered:hover:bg-primary", "bg-primary", "bg-secondary"]
  const load = () => componentCode(repo, [T], undefined, { composition: true })
  const control = (code: Awaited<ReturnType<typeof load>>, cls: string, prop: string) => value(code.elements(el("div", [], {}, [el("span", [cls], {}, [], "part.c")]), LTR), `part.c|${prop}`)

  it("applies to a descendant of an element carrying the attribute, at any depth, and not to the carrier itself", async () => {
    const NONE = await bareBackground()
    const code = await load()
    const muted = control(code, "bg-muted", "background-color")
    const tree = (attrs: Record<string, string>, depth: number) => {
      let leaf = el("span", ["in-data-numbered:bg-muted"], {}, [], "part.x")
      for (let i = 1; i < depth; i++) leaf = el("span", [], {}, [leaf])
      return el("pre", [], attrs, [leaf])
    }
    expect(value(code.elements(tree({ "data-numbered": "" }, 1), LTR), "part.x|background-color")).toBe(muted)
    expect(value(code.elements(tree({ "data-numbered": "" }, 3), LTR), "part.x|background-color")).toBe(muted)
    expect(value(code.elements(tree({}, 1), LTR), "part.x|background-color")).toBe(NONE)
    // The attribute on the element itself is not an ancestor.
    expect(value(code.elements(el("div", [], {}, [el("span", ["in-data-numbered:bg-muted"], { "data-numbered": "" }, [], "part.x")]), LTR), "part.x|background-color")).toBe(NONE)
    expect(code.unsupportedSelectors.filter((s) => s.includes("in-data"))).toEqual([])
  })

  it("matches an attribute value exactly and composes with element states and the color mode", async () => {
    const NONE = await bareBackground()
    const code = await load()
    const destructive = control(code, "text-destructive", "foreground-color")
    const sized = (size: string) => el("div", [], { "data-size": size }, [el("span", ["in-data-[size=sm]:text-destructive"], {}, [], "part.x")])
    expect(value(code.elements(sized("sm"), LTR), "part.x|foreground-color")).toBe(destructive)
    expect(value(code.elements(sized("default"), LTR), "part.x|foreground-color")).not.toBe(destructive)
    const hovered = (attrs: Record<string, string>, s: CodeState) => value(code.elements(el("pre", [], attrs, [el("span", ["in-data-numbered:hover:bg-primary"], {}, [], "part.x")]), s), "part.x|background-color")
    const accent = control(code, "bg-primary", "background-color")
    expect([hovered({ "data-numbered": "" }, { ...LTR, hover: true }), hovered({ "data-numbered": "" }, LTR), hovered({}, { ...LTR, hover: true })]).toEqual([accent, NONE, NONE])
    // Dark mode: the same rule, the dark token.
    const darkMuted = value(code.elements(el("div", [], {}, [el("span", ["bg-muted"], {}, [], "part.c")]), DARK), "part.c|background-color")
    expect(value(code.elements(el("pre", [], { "data-numbered": "" }, [el("span", ["in-data-numbered:bg-muted"], {}, [], "part.x")]), DARK), "part.x|background-color")).toBe(darkMuted)
  })

  it("stays unsupported in standalone evaluation (no tree), except the slot markers it already read", async () => {
    const code = await componentCode(repo, [["in-data-numbered:bg-primary", "in-data-[slot=tooltip-content]:bg-primary"]])
    expect(code.unsupportedSelectors).toEqual([":where([data-numbered]) .in-data-numbered\\:bg-primary"])
  })

  it("keeps the memoized evaluator equal to the reference reading when only an ancestor attribute differs", async () => {
    const code = await load()
    const memo = code.elementsEvaluator()
    for (const attrs of [{ "data-numbered": "" }, {}, { "data-numbered": "" }, { "data-size": "sm" }, {}] as Record<string, string>[]) {
      const tree = el("pre", [], attrs, [el("span", ["in-data-numbered:bg-muted", "in-data-[size=sm]:text-destructive"], {}, [], "part.x")])
      expect(JSON.stringify([...memo.elements(tree, LTR)])).toBe(JSON.stringify([...code.elements(tree, LTR)]))
    }
  })
})

describe("parent-attribute child context ([[data-slot=x]>&]:)", () => {
  const T = ["[[data-slot=box]>&]:bg-muted", "[[data-slot=box]>&]:*:[button]:bg-primary", "group-data-[size=sm]/box:[[data-slot=box]>&]:text-destructive", "bg-muted", "bg-primary", "text-destructive", "bg-secondary"]
  const load = () => componentCode(repo, [T], undefined, { composition: true })

  it("applies to a direct child of the attribute's element only: not deeper, not the element itself", async () => {
    const NONE = await bareBackground()
    const code = await load()
    const muted = value(code.elements(el("div", [], {}, [el("span", ["bg-muted"], {}, [], "part.c")]), LTR), "part.c|background-color")
    const bg = (tree: ElementSpec) => value(code.elements(tree, LTR), "part.x|background-color")
    const x = el("div", ["[[data-slot=box]>&]:bg-muted"], {}, [], "part.x")
    expect(bg(el("div", [], { "data-slot": "box" }, [x]))).toBe(muted)
    expect(bg(el("div", [], { "data-slot": "box" }, [el("div", [], {}, [x])]))).toBe(NONE)
    expect(bg(el("div", [], { "data-slot": "other" }, [x]))).toBe(NONE)
    expect(bg(el("div", [], {}, [el("div", ["[[data-slot=box]>&]:bg-muted"], { "data-slot": "box" }, [], "part.x")]))).toBe(NONE)
  })

  it("styles the owner's children only while the owner is in that context, and composes with a named group", async () => {
    const NONE = await bareBackground()
    const code = await load()
    const accent = value(code.elements(el("div", [], {}, [el("span", ["bg-primary"], {}, [], "part.c")]), LTR), "part.c|background-color")
    const destructive = value(code.elements(el("div", [], {}, [el("span", ["text-destructive"], {}, [], "part.c")]), LTR), "part.c|foreground-color")
    const owner = (inside: boolean, size = "default") => {
      const actions = el("div", ["[[data-slot=box]>&]:*:[button]:bg-primary", "group-data-[size=sm]/box:[[data-slot=box]>&]:text-destructive"], {}, [el("button", [], {}, [], "part.button"), el("span", [], {}, [], "part.other")], "part.actions")
      return el("div", ["group/box"], { "data-slot": inside ? "box" : "plain", "data-size": size }, [actions])
    }
    expect(value(code.elements(owner(true), LTR), "part.button|background-color")).toBe(accent)
    expect(value(code.elements(owner(true), LTR), "part.other|background-color")).toBe(NONE)
    expect(value(code.elements(owner(false), LTR), "part.button|background-color")).toBe(NONE)
    expect([value(code.elements(owner(true, "sm"), LTR), "part.actions|foreground-color"), value(code.elements(owner(true), LTR), "part.actions|foreground-color") === destructive, value(code.elements(owner(false, "sm"), LTR), "part.actions|foreground-color") === destructive]).toEqual([destructive, false, false])
    expect(code.unsupportedSelectors).toEqual([])
  })

  it("reports an unread condition with the whole selector and its at-rule", async () => {
    const code = await componentCode(repo, [["[[data-slot=box]>&]:pointer-coarse:opacity-100"]], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual(["@media (pointer: coarse) [data-slot=box] > .\\[\\[data-slot\\=box\\]\\>\\&\\]\\:pointer-coarse\\:opacity-100"])
  })

  it("keeps the memoized evaluator equal to the reference reading when only the parent's attribute differs", async () => {
    const code = await load()
    const memo = code.elementsEvaluator()
    for (const slot of ["box", "plain", "box"]) {
      const tree = el("div", [], { "data-slot": slot }, [el("div", ["[[data-slot=box]>&]:bg-muted", "[[data-slot=box]>&]:*:[button]:bg-primary"], {}, [el("button", [], {}, [], "part.button")], "part.x")])
      expect(JSON.stringify([...memo.elements(tree, LTR)])).toBe(JSON.stringify([...code.elements(tree, LTR)]))
    }
  })
})

describe("::before (opt-in)", () => {
  const T = ["before:text-muted-foreground", "before:bg-muted", "in-data-numbered:before:bg-primary", "text-destructive", "text-muted-foreground", "bg-muted", "bg-primary"]
  const line = (classes: string[], attrs: Record<string, string> = {}) => el("pre", [], attrs, [el("span", classes, {}, [], "part.line", { pseudo: { before: "part.number" } })])

  it("reads ::before declarations as the declarations of the part it represents, separately from the element's own", async () => {
    const NONE = await bareBackground()
    const code = await componentCode(repo, [T], undefined, { composition: true, before: true })
    const c = (cls: string, prop: string) => value(code.elements(el("div", [], {}, [el("span", [cls], {}, [], "part.c")]), LTR), `part.c|${prop}`)
    const m = code.elements(line(["before:text-muted-foreground", "before:bg-muted"]), LTR)
    expect([value(m, "part.number|foreground-color"), value(m, "part.number|background-color")]).toEqual([c("text-muted-foreground", "foreground-color"), c("bg-muted", "background-color")])
    // The element's own values are not the pseudo-element's.
    expect(value(m, "part.line|background-color")).toBe(NONE)
    expect(code.unsupportedSelectors.filter((s) => s.includes("::before"))).toEqual([])
  })

  it("inherits the element's color when it sets none, and composes with ancestor attributes", async () => {
    const NONE = await bareBackground()
    const code = await componentCode(repo, [T], undefined, { composition: true, before: true })
    const c = (cls: string, prop: string) => value(code.elements(el("div", [], {}, [el("span", [cls], {}, [], "part.c")]), LTR), `part.c|${prop}`)
    expect(value(code.elements(line(["text-destructive"]), LTR), "part.number|foreground-color")).toBe(c("text-destructive", "foreground-color"))
    expect(value(code.elements(line(["in-data-numbered:before:bg-primary"], { "data-numbered": "" }), LTR), "part.number|background-color")).toBe(c("bg-primary", "background-color"))
    expect(value(code.elements(line(["in-data-numbered:before:bg-primary"]), LTR), "part.number|background-color")).toBe(NONE)
  })

  it("stays unsupported without the option, so earlier reports are unchanged", async () => {
    const code = await componentCode(repo, [T], undefined, { composition: true })
    expect(code.unsupportedSelectors.filter((s) => s.includes("::before")).length).toBe(3)
  })
})

describe("specificity of the new forms (synthetic stylesheets, rule order controlled)", () => {
  // A chain of elements, outermost first; the last one is evaluated.
  const chain = (...specs: { classes?: string[]; attrs?: Record<string, string> }[]): ElementContext => {
    let parent: ElementContext | undefined
    let e!: ElementContext
    for (const s of specs) {
      e = { tag: "div", classes: new Set(s.classes ?? []), attrs: new Map(Object.entries(s.attrs ?? {})), parent, children: [] }
      parent?.children.push(e)
      parent = e
    }
    return e
  }
  const color = (css: string, e: ElementContext) => createCascade(parseCompiled(`@layer utilities {\n${css}\n}`), { composition: true }).compute([...e.classes], { ...LTR, element: e }).declarations.root.get("color")

  it(":where([attr]) .x is (0,1,0): a later .y wins, an earlier .y[data-z] (0,2,0) wins too", () => {
    const css = `:where([data-numbered]) .x { color: red; }\n.y { color: blue; }\n.z[data-z] { color: green; }`
    expect(color(css, chain({ attrs: { "data-numbered": "" } }, { classes: ["x"] }))).toBe("red")
    expect(color(css, chain({ attrs: { "data-numbered": "" } }, { classes: ["x", "y"] }))).toBe("blue")
    const earlier = `.z[data-z] { color: green; }\n:where([data-numbered]) .x { color: red; }`
    expect(color(earlier, chain({ attrs: { "data-numbered": "" } }, { classes: ["x", "z"], attrs: { "data-z": "" } }))).toBe("green")
  })

  it("[attr] > .x is (0,2,0): it beats a later .y, and loses to a later .z[data-z] of equal specificity", () => {
    const css = `[data-slot=box] > .x { color: red; }\n.y { color: blue; }\n.z[data-z] { color: green; }`
    expect(color(css, chain({ attrs: { "data-slot": "box" } }, { classes: ["x", "y"] }))).toBe("red")
    expect(color(css, chain({ attrs: { "data-slot": "box" } }, { classes: ["x", "y", "z"], attrs: { "data-z": "" } }))).toBe("green")
    expect(color(css, chain({ attrs: { "data-slot": "other" } }, { classes: ["x", "y"] }))).toBe("blue")
  })
})

describe("classes behind the new prefixes", () => {
  it("are represented: their rules are found by class, not reported as producing no CSS", async () => {
    const classes = ["in-data-numbered:bg-primary", "[[data-slot=box]>&]:bg-primary", "[[data-slot=box]>&]:*:[button]:bg-primary"]
    const code = await componentCode(repo, [classes], undefined, { composition: true })
    expect(code.unrepresentedClasses.filter((c) => classes.includes(c))).toEqual([])
  })
})

describe("the block padding shorthand per side (Step 6f-2)", () => {
  const sides = (css: string, classes: string[]) => {
    const d = createCascade(parseCompiled(`@layer utilities {\n${css}\n}`)).compute(classes, LTR).declarations.root
    return [d.get("padding-top"), d.get("padding-bottom")]
  }

  it("a later padding-block of equal specificity overrides an earlier padding-bottom, as in CSS", () => {
    expect(sides(".a { padding-bottom: 2px; }\n.b { padding-block: 5px; }", ["a", "b"])).toEqual(["5px", "5px"])
  })

  it("an earlier padding-block leaves a later side alone, and a multi-value shorthand is not split", () => {
    expect(sides(".b { padding-block: 5px; }\n.a { padding-bottom: 2px; }", ["a", "b"])).toEqual(["5px", "2px"])
    expect(sides(".a { padding-bottom: 2px; }\n.b { padding-block: 5px 6px; }", ["a", "b"])).toEqual([undefined, "2px"])
  })
})
