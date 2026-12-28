// Sidebar's reductions (ADR S6-81): the fixed parts and fixed props are held at one value in the
// enumeration; these exhaustive tests show that each changes no other compared value in every one of
// the 27,648 enumerated combinations (every side, variant, collapsible mode, collapsed state, menu
// button size, active, focused, disabled and sub-active state, menu action presence, color mode,
// direction and hover). A fresh evaluator per removal bounds memory.

import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { loadSidebarCode, SIDEBAR_BASE, SIDEBAR_DESCENDANTS, SIDEBAR_FIXED_PARTS, SIDEBAR_PROPERTIES, sidebarTree, type SidebarCode, type SidebarShape } from "../src/components/sidebar.ts"

const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const PARTS = [...new Set(SIDEBAR_PROPERTIES.map(([p]) => p))]

function domain() {
  const out: { s: SidebarShape; st: CodeState }[] = []
  for (const side of ["left", "right"]) for (const variant of ["sidebar", "floating", "inset"]) for (const collapsible of ["offcanvas", "icon", "none"]) for (const collapsed of [false, true]) for (const size of ["default", "sm", "lg"])
    for (const active of [false, true]) for (const focus of [false, true]) for (const disabled of [false, true]) for (const subActive of [false, true]) for (const action of [false, true])
      for (const dark of [false, true]) for (const dir of ["ltr", "rtl"] as const) for (const hover of [false, true])
        out.push({ s: { ...SIDEBAR_BASE, side, variant, collapsible, collapsed, size, active, focus, disabled, subActive, action }, st: { dark, dir, hover, focusVisible: focus, disabled } as CodeState })
  return out
}

/** Per combination and part, the part's compared values (one digest each). */
function digests(code: SidebarCode, shapes: ReturnType<typeof domain>, change: Partial<SidebarShape>) {
  const e = code.elementsEvaluator()
  return shapes.map(({ s, st }) => {
    const m = e.elements(sidebarTree(code, { ...s, ...change }), st)
    return PARTS.map((p) => JSON.stringify(SIDEBAR_PROPERTIES.filter(([x]) => x === p).map(([x, q]) => m.get(`${x}|${q}`)?.value ?? null)))
  })
}
const differing = (a: string[][], b: string[][], skip: ReadonlySet<string>) => {
  const out = new Set<string>()
  a.forEach((row, i) => row.forEach((d, j) => { if (!skip.has(PARTS[j]!) && d !== b[i]![j]) out.add(PARTS[j]!) }))
  return [...out]
}

describe("Sidebar reductions", () => {
  const shapes = domain()
  let code: SidebarCode
  let full: string[][]

  it("covers every enumerated combination", async () => {
    code = await loadSidebarCode(repo)
    full = digests(code, shapes, {})
    expect(shapes).toHaveLength(27_648)
  }, 120_000)

  it("removing any fixed part changes no other part's compared value (its descendants leave with it)", () => {
    const result = Object.fromEntries(SIDEBAR_FIXED_PARTS.map(({ id }) => [id, differing(full, digests(code, shapes, { absent: new Set([id]) }), new Set([id, ...(SIDEBAR_DESCENDANTS[id] ?? [])]))]))
    expect(result).toEqual(Object.fromEntries(SIDEBAR_FIXED_PARTS.map(({ id }) => [id, []])))
  }, 600_000)

  it("detects a dependent part: the menu action's absence changes the menu button's end padding (the control)", () => {
    expect(differing(full, digests(code, shapes, { action: false }), new Set(["part.menu-action"]))).toEqual(["part.menu-button"])
  }, 120_000)

  it("the outline menu button changes only its own background (and shadow); the sm submenu button only its own font size", () => {
    const own = (part: string, changed: string[][]) => {
      const j = PARTS.indexOf(part)
      const props = SIDEBAR_PROPERTIES.filter(([x]) => x === part).map(([, q]) => q)
      const out = new Set<string>()
      full.forEach((row, i) => { const a = JSON.parse(row[j]!) as unknown[]; const b = JSON.parse(changed[i]![j]!) as unknown[]; props.forEach((q, k) => { if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.add(q) }) })
      return [...out]
    }
    const outline = digests(code, shapes, { menuButtonVariant: "outline" })
    // The outline's 1 px shadow is a box-shadow without a ring: it changes no ring property.
    expect([differing(full, outline, new Set(["part.menu-button"])), own("part.menu-button", outline)]).toEqual([[], ["background-color"]])
    const sm = digests(code, shapes, { subButtonSize: "sm" })
    expect([differing(full, sm, new Set(["part.menu-sub-button"])), own("part.menu-sub-button", sm)]).toEqual([[], ["font-size"]])
  }, 300_000)
})
