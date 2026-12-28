import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { createCascade, type CodeState, type ElementContext } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { parseCompiled } from "../src/code/tailwind.ts"

// Shared evaluator readings for Step 6f-5a (unnamed groups, peers and group or peer pseudo-classes in
// composed trees), on real Tailwind compilation of synthetic class lists. Expected values come from CSS
// semantics: each case compares a part with a control part that carries the plain utility, never with
// the evaluator's own output for the same selector.
const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const LTR = { dark: false, dir: "ltr" } as CodeState
const HOVER = { dark: false, dir: "ltr", hover: true } as CodeState
const MD = "media (width >= 48rem)"
const value = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const el = (tag: string, classes: string[], attrs: Record<string, string> = {}, children: ElementSpec[] = [], part?: string, extra: Partial<ElementSpec> = {}): ElementSpec => ({ ...(part ? { part } : {}), tag, classes, attrs, children, ...extra })

const CLASSES = [
  // unnamed groups
  "group-data-[collapsible=icon]:bg-muted", "bg-primary", "bg-muted", "bg-secondary", "text-destructive", "opacity-0", "opacity-100",
  "h-4", "h-8", "group-data-[collapsible=icon]:h-8!", "data-[side=left]:group-data-[collapsible=offcanvas]:bg-muted",
  "hover:group-data-[collapsible=offcanvas]:bg-secondary", "group-data-[disabled=true]:opacity-50", "opacity-50",
  // peers
  "peer-data-[variant=inset]:bg-muted", "md:peer-data-[variant=inset]:bg-secondary", "peer-data-[variant=inset]:peer-data-[state=collapsed]:text-destructive",
  "peer-data-[size=lg]/menu-button:bg-muted", "peer-hover/menu-button:text-destructive", "peer-data-active/menu-button:text-destructive",
  // named groups with pseudo-classes
  "group-hover/menu-item:opacity-100", "group-focus-within/menu-item:opacity-100",
]
const load = (composition = true, relations = composition) => componentCode(repo, [CLASSES], undefined, { composition, relations, media: [MD] })
type Code = Awaited<ReturnType<typeof load>>
/** The value of a plain utility on a part with no context: the expected value of a matching rule. */
const control = (code: Code, cls: string, prop: string, state = LTR) => value(code.elements(el("div", [], {}, [el("span", [cls], {}, [], "part.c")]), state), `part.c|${prop}`)
const read = (code: Code, tree: ElementSpec, prop: string, state = LTR) => value(code.elements(tree, state), `part.x|${prop}`)

describe("unnamed groups with an attribute (group-data-[…]:)", () => {
  const x = (cls: string[]) => el("span", cls, {}, [], "part.x")
  it("applies under an ancestor with the class group and the attribute, at any depth, and not without either", async () => {
    const code = await load()
    const [muted, primary] = [control(code, "bg-muted", "background-color"), control(code, "bg-primary", "background-color")]
    const cls = ["bg-primary", "group-data-[collapsible=icon]:bg-muted"]
    expect(read(code, el("div", ["group"], { "data-collapsible": "icon" }, [x(cls)]), "background-color")).toBe(muted)
    expect(read(code, el("div", ["group"], { "data-collapsible": "icon" }, [el("div", [], {}, [el("div", [], {}, [x(cls)])])]), "background-color")).toBe(muted)
    // Another value, no group class, or the attribute on the element itself: no match.
    expect(read(code, el("div", ["group"], { "data-collapsible": "offcanvas" }, [x(cls)]), "background-color")).toBe(primary)
    expect(read(code, el("div", [], { "data-collapsible": "icon" }, [x(cls)]), "background-color")).toBe(primary)
    expect(read(code, el("div", [], {}, [el("span", ["group", ...cls], { "data-collapsible": "icon" }, [], "part.x")]), "background-color")).toBe(primary)
    // A named group is not an unnamed one.
    expect(read(code, el("div", ["group/menu"], { "data-collapsible": "icon" }, [x(cls)]), "background-color")).toBe(primary)
    // Any ancestor qualifies, not only the nearest group (CSS descendant combinator).
    expect(read(code, el("div", ["group"], { "data-collapsible": "icon" }, [el("div", ["group"], { "data-collapsible": "offcanvas" }, [x(cls)])]), "background-color")).toBe(muted)
  })

  it("orders by specificity and importance: the group rule beats the plain utility, and !important beats both", async () => {
    const code = await load()
    const icon = (cls: string[]) => el("div", ["group"], { "data-collapsible": "icon" }, [x(cls)])
    // The rule order in the stylesheet puts h-8! after h-4; importance decides regardless.
    expect(read(code, icon(["h-4", "group-data-[collapsible=icon]:h-8!"]), "height")).toBe(control(code, "h-8", "height"))
    expect(read(code, el("div", ["group"], {}, [x(["h-4", "group-data-[collapsible=icon]:h-8!"])]), "height")).toBe(control(code, "h-4", "height"))
  })

  it("combines with the element's own attribute and with :hover", async () => {
    const code = await load()
    const [muted, secondary, primary] = ["bg-muted", "bg-secondary", "bg-primary"].map((c) => control(code, c, "background-color"))
    const own = (attrs: Record<string, string>, group: Record<string, string>) => el("div", ["group"], group, [el("span", ["bg-primary", "data-[side=left]:group-data-[collapsible=offcanvas]:bg-muted"], attrs, [], "part.x")])
    expect(read(code, own({ "data-side": "left" }, { "data-collapsible": "offcanvas" }), "background-color")).toBe(muted)
    expect(read(code, own({ "data-side": "right" }, { "data-collapsible": "offcanvas" }), "background-color")).toBe(primary)
    expect(read(code, own({ "data-side": "left" }, {}), "background-color")).toBe(primary)
    const hovered = el("div", ["group"], { "data-collapsible": "offcanvas" }, [x(["bg-primary", "hover:group-data-[collapsible=offcanvas]:bg-secondary"])])
    expect(read(code, hovered, "background-color", HOVER)).toBe(secondary)
    expect(read(code, hovered, "background-color")).toBe(primary)
  })

  it("keeps the group[data-disabled=true] reading on its flag (unchanged), and reads nothing standalone", async () => {
    const code = await load()
    const t = el("div", ["group"], { "data-disabled": "true" }, [x(["opacity-100", "group-data-[disabled=true]:opacity-50"])])
    expect(read(code, t, "opacity")).toBe(control(code, "opacity-100", "opacity"))
    expect(read(code, t, "opacity", { ...LTR, groupDisabled: true })).toBe(control(code, "opacity-50", "opacity"))
    expect((await load(false)).unsupportedSelectors.filter((s) => s.includes(":where(.group)[data-collapsible"))).not.toEqual([])
    expect(code.unsupportedSelectors.filter((s) => s.includes(":where(.group)"))).toEqual([])
  })
})

describe("peers with an attribute or a pseudo-class (peer-data-[…]:, peer-hover/name:)", () => {
  const x = (cls: string[], attrs: Record<string, string> = {}) => el("span", cls, attrs, [], "part.x")
  it("applies after an earlier sibling with the class peer and the attribute, and not after a later one, an ancestor or a non-peer", async () => {
    const code = await load()
    const [muted, primary] = [control(code, "bg-muted", "background-color"), control(code, "bg-primary", "background-color")]
    const cls = ["bg-primary", "peer-data-[variant=inset]:bg-muted"]
    const peer = (attrs: Record<string, string>, classes = ["peer"]) => el("div", classes, attrs)
    expect(read(code, el("div", [], {}, [peer({ "data-variant": "inset" }), x(cls)]), "background-color")).toBe(muted)
    // Any earlier sibling (general sibling combinator), not only the adjacent one.
    expect(read(code, el("div", [], {}, [peer({ "data-variant": "inset" }), el("i", []), x(cls)]), "background-color")).toBe(muted)
    expect(read(code, el("div", [], {}, [x(cls), peer({ "data-variant": "inset" })]), "background-color")).toBe(primary)
    expect(read(code, el("div", ["peer"], { "data-variant": "inset" }, [x(cls)]), "background-color")).toBe(primary)
    expect(read(code, el("div", [], {}, [peer({ "data-variant": "inset" }, []), x(cls)]), "background-color")).toBe(primary)
    expect(read(code, el("div", [], {}, [peer({ "data-variant": "floating" }), x(cls)]), "background-color")).toBe(primary)
  })

  it("reads two peer conditions independently (each from any earlier peer) and under a matching media query", async () => {
    const code = await load()
    const [destructive, none] = [control(code, "text-destructive", "foreground-color"), read(code, el("div", [], {}, [x([])]), "foreground-color")]
    const cls = ["peer-data-[variant=inset]:peer-data-[state=collapsed]:text-destructive"]
    expect(read(code, el("div", [], {}, [el("div", ["peer"], { "data-variant": "inset", "data-state": "collapsed" }), x(cls)]), "foreground-color")).toBe(destructive)
    expect(read(code, el("div", [], {}, [el("div", ["peer"], { "data-variant": "inset" }), el("div", ["peer"], { "data-state": "collapsed" }), x(cls)]), "foreground-color")).toBe(destructive)
    expect(read(code, el("div", [], {}, [el("div", ["peer"], { "data-variant": "inset", "data-state": "expanded" }), x(cls)]), "foreground-color")).toBe(none)
    expect(read(code, el("div", [], {}, [el("div", ["peer"], { "data-variant": "inset" }), x(["bg-primary", "md:peer-data-[variant=inset]:bg-secondary"])]), "background-color")).toBe(control(code, "bg-secondary", "background-color"))
  })

  it("matches a named peer only by its own name, and reads peer-hover document-wide as :hover is", async () => {
    const code = await load()
    const [muted, primary] = [control(code, "bg-muted", "background-color"), control(code, "bg-primary", "background-color")]
    const cls = ["bg-primary", "peer-data-[size=lg]/menu-button:bg-muted"]
    expect(read(code, el("li", [], {}, [el("button", ["peer/menu-button"], { "data-size": "lg" }), x(cls)]), "background-color")).toBe(muted)
    expect(read(code, el("li", [], {}, [el("button", ["peer"], { "data-size": "lg" }), x(cls)]), "background-color")).toBe(primary)
    expect(read(code, el("li", [], {}, [el("button", ["peer/menu-action"], { "data-size": "lg" }), x(cls)]), "background-color")).toBe(primary)
    const hover = el("li", [], {}, [el("button", ["peer/menu-button"]), x(["peer-hover/menu-button:text-destructive"])])
    expect(read(code, hover, "foreground-color", HOVER)).toBe(control(code, "text-destructive", "foreground-color"))
    expect(read(code, hover, "foreground-color")).toBe(read(code, el("li", [], {}, [x([])]), "foreground-color"))
    expect(read(code, el("li", [], {}, [x(["peer-hover/menu-button:text-destructive"])]), "foreground-color", HOVER)).toBe(read(code, el("li", [], {}, [x([])]), "foreground-color"))
  })

  it("reads the data-active custom variant's alternative list (DSC-156 option A; test/evaluator-dsc156.test.ts)", async () => {
    const code = await load()
    expect(code.unsupportedSelectors.filter((s) => s.includes(":where(.peer"))).toEqual([])
  })
})

describe("named groups with :hover and :focus-within", () => {
  const item = (children: ElementSpec[]) => el("li", ["group/menu-item"], {}, children)
  it("reads group-hover document-wide under the named group, and group-focus-within from the focused element in the group", async () => {
    const code = await load()
    const [shown, hidden] = [control(code, "opacity-100", "opacity"), control(code, "opacity-0", "opacity")]
    const action = el("button", ["opacity-0", "group-hover/menu-item:opacity-100"], {}, [], "part.x")
    expect(read(code, item([action]), "opacity", HOVER)).toBe(shown)
    expect(read(code, item([action]), "opacity")).toBe(hidden)
    expect(read(code, el("li", ["group/other"], {}, [action]), "opacity", HOVER)).toBe(hidden)
    const within = (focused: boolean) => item([el("a", [], {}, [], undefined, focused ? { focused: true } : {}), el("button", ["opacity-0", "group-focus-within/menu-item:opacity-100"], {}, [], "part.x")])
    expect(read(code, within(true), "opacity")).toBe(shown)
    expect(read(code, within(false), "opacity")).toBe(hidden)
    // The element itself focused is within the group too.
    expect(read(code, item([el("button", ["opacity-0", "group-focus-within/menu-item:opacity-100"], {}, [], "part.x", { focused: true })]), "opacity")).toBe(shown)
  })
})

describe("specificity, on synthetic stylesheets with a controlled rule order", () => {
  const ctx = (tag: string, classes: string[], attrs: Record<string, string> = {}, children: ElementContext[] = [], focused = false): ElementContext => {
    const e: ElementContext = { tag, classes: new Set(classes), attrs: new Map(Object.entries(attrs)), children, ...(focused ? { focused } : {}) }
    for (const c of children) c.parent = e
    return e
  }
  const color = (css: string, e: ElementContext, state = LTR) => createCascade(parseCompiled(`@layer utilities {\n${css}\n}`), { composition: true, relations: true }).compute([...e.classes], { ...state, element: e }).declarations.root.get("color")
  it(".x:is(:where(.group)[data-a] *) is (0,2,0): it beats a later .y, and loses to a later .z[data-z] of equal specificity", () => {
    const css = `.x:is(:where(.group)[data-a="1"] *) { color: red; }\n.y { color: blue; }\n.z[data-z] { color: green; }`
    const leaf = (classes: string[], attrs: Record<string, string> = {}) => { const l = ctx("span", classes, attrs); ctx("div", ["group"], { "data-a": "1" }, [l]); return l }
    expect(color(css, leaf(["x", "y"]))).toBe("red")
    expect(color(css, leaf(["x", "z"], { "data-z": "" }))).toBe("green")
  })
  it(".x:is(:where(.peer\\/n)[data-a] ~ *) is (0,2,0) and .x:is(:where(.group\\/n):focus-within *) is (0,2,0)", () => {
    const peerCss = `.x:is(:where(.peer\\/n)[data-a="1"] ~ *) { color: red; }\n.y { color: blue; }`
    const sib = ctx("span", ["x", "y"]); ctx("div", [], {}, [ctx("i", ["peer/n"], { "data-a": "1" }), sib])
    expect(color(peerCss, sib)).toBe("red")
    const withinCss = `.x:is(:where(.group\\/n):focus-within *) { color: red; }\n.y { color: blue; }`
    const inner = ctx("span", ["x", "y"]); ctx("div", ["group/n"], {}, [ctx("a", [], {}, [], true), inner])
    expect(color(withinCss, inner)).toBe("red")
    const hoverCss = `.x:is(:where(.group\\/n):hover *) { color: red; }\n.y { color: blue; }`
    const hovered = ctx("span", ["x", "y"]); ctx("div", ["group/n"], {}, [hovered])
    expect(color(hoverCss, hovered, HOVER)).toBe("red")
  })
})

describe("opt-in", () => {
  it("reads none of these forms in composition without the relations opt-in, and the named group with an attribute as before", async () => {
    const off = await load(true, false)
    const kinds = (code: Code) => code.unsupportedSelectors.filter((s) => /:where\(\.(group|peer)\)|:where\(\.peer\\\/|:where\(\.group\\\/[a-z-]+\):(hover|focus-within)/.test(s)).length
    expect(kinds(off)).toBe(12)
    expect(kinds(await load())).toBe(0)
    const named = el("div", ["group/menu"], { "data-size": "lg" }, [el("span", ["bg-primary", "group-data-[size=lg]/menu:bg-muted"], {}, [], "part.x")])
    const code = await componentCode(repo, [["bg-primary", "bg-muted", "group-data-[size=lg]/menu:bg-muted"]], undefined, { composition: true })
    expect(read(code, named, "background-color")).toBe(control(code, "bg-muted", "background-color"))
  })
})

describe("memoized evaluation", () => {
  it("equals the reference reading when only a peer's or an ancestor group's attribute differs", async () => {
    const code = await load()
    const memo = code.elementsEvaluator()
    const trees = [
      el("div", [], {}, [el("div", ["peer"], { "data-variant": "inset" }), el("span", ["bg-primary", "peer-data-[variant=inset]:bg-muted"], {}, [], "part.x")]),
      el("div", [], {}, [el("div", ["peer"], { "data-variant": "floating" }), el("span", ["bg-primary", "peer-data-[variant=inset]:bg-muted"], {}, [], "part.x")]),
      el("div", ["group"], { "data-collapsible": "icon" }, [el("span", ["bg-primary", "group-data-[collapsible=icon]:bg-muted"], {}, [], "part.x")]),
      el("div", ["group"], { "data-collapsible": "none" }, [el("span", ["bg-primary", "group-data-[collapsible=icon]:bg-muted"], {}, [], "part.x")]),
    ]
    for (const t of [...trees, ...trees]) expect(JSON.stringify([...memo.elements(t, LTR)])).toBe(JSON.stringify([...code.elements(t, LTR)]))
  })
})
