// The Radix components (scripts/radix.ts): generated from the recorded Radix files and Shadgentic's
// changes, up to date, and every change lands except the parts Radix doesn't have.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { generate } from "../scripts/radix.ts"
import { anchors, applySwaps, classes, minus, pinnedUpstream, transplant } from "../src/transplant.ts"

const repo = fileURLToPath(new URL("../../..", import.meta.url))
const out = join(repo, "apps/website/registry/radix-nova")

describe("Radix components", () => {
  const { files, skipped } = generate()

  it("are up to date with the recorded Radix files and Shadgentic's components", () => {
    expect(Object.keys(files)).toHaveLength(63)
    for (const [name, text] of Object.entries(files)) expect(readFileSync(join(out, "ui", name), "utf8"), name).toBe(text)
  })

  it("skip only the parts Radix doesn't have, Progress's label and value; Drawer's handle and popup and Navigation Menu's popup (Radix's viewport) are mapped by hand (mapped.json)", () => {
    expect(Object.keys(skipped).sort()).toEqual(["progress.tsx"])
    const drawer = classes(files["drawer.tsx"]!)
    for (const c of ["bg-drawer-handle", "text-drawer-text-sm", "data-[vaul-drawer-direction=bottom]:border-t-drawer-border-width", "data-[vaul-drawer-direction=top]:border-b-drawer-border-width", "border-drawer-border"]) expect(drawer, c).toContain(c)
    for (const c of ["bg-muted", "text-sm", "data-[vaul-drawer-direction=bottom]:border-t", "data-[vaul-drawer-direction=top]:border-b"]) expect(drawer, c).not.toContain(c)
    expect((JSON.parse(readFileSync(join(out, "generated.json"), "utf8")) as { skipped: unknown }).skipped).toEqual(skipped)
  })
})

describe("transplant", () => {
  it("moves each class change onto the same part (data-slot, cva variant key) in any order, and reports parts the target lacks", () => {
    const base = [
      "const buttonVariants = cva(\"rounded-lg\", {",
      "  variants: {",
      "    size: {",
      "      default: \"h-8 gap-1.5 px-2.5 text-sm\",",
      "    },",
      "  },",
      "})",
      "function Overlay() {",
      "  return <div data-slot=\"overlay\" className=\"fixed bg-black/10 p-1\" />",
      "}",
      "function Label() {",
      "  return <span data-slot=\"label\" className=\"text-sm font-medium\" />",
      "}",
    ].join("\n")
    const ours = base.replace("h-8 gap-1.5", "h-button-height gap-1.5").replace("fixed bg-black/10", "fixed bg-overlay").replace("text-sm font-medium", "text-label font-medium")
    const target = [
      "function Overlay() {",
      "  return <Primitive.Overlay data-slot=\"overlay\" className=\"fixed p-1 bg-black/10 duration-100\" />",
      "}",
      "const buttonVariants = cva(\"rounded-lg\", {",
      "  variants: {",
      "    size: {",
      "      default: \"h-8 gap-1.5 px-2.5 text-sm has-x\",",
      "    },",
      "  },",
      "})",
    ].join("\n")
    const t = transplant(base, ours, target)
    expect(t.content).toContain('className="fixed p-1 bg-overlay duration-100"')
    expect(t.content).toContain('default: "h-button-height gap-1.5 px-2.5 text-sm has-x"')
    expect(t.content).not.toContain("text-label")
    expect(t.skipped).toEqual([expect.stringContaining("text-sm font-medium")])
  })
  it("changes each part sharing a class string with another (a menu's checkbox and radio items) on its own line", () => {
    const item = (slot: string, cls: string) => [`      data-slot="${slot}"`, `      className="${cls}"`]
    const file = (a: string, b: string) => ["function Menu() {", ...item("menu-checkbox-item", a), ...item("menu-radio-item", b), "}"].join("\n")
    const t = transplant(file("flex gap-1.5 text-sm", "flex gap-1.5 text-sm"), file("flex gap-menu-gap text-sm", "flex gap-menu-gap text-sm"), file("flex gap-1.5 text-sm pr-8", "flex gap-1.5 text-sm pr-8"))
    expect(t).toEqual({ content: file("flex gap-menu-gap text-sm pr-8", "flex gap-menu-gap text-sm pr-8"), skipped: [] })
  })
})

describe("hand mappings", () => {
  // As shadcn writes class strings: one per line inside cn().
  const file = '      data-slot="a"\n      className={cn(\n        "flex text-sm border-t",\n        className\n      )}\n      data-slot="b"\n      className={cn("flex text-sm", className)}\n'
  it("swap a class or end the class string on the one line carrying the marker", () => {
    expect(applySwaps(file, [{ in: "border-t", from: "text-sm", to: "text-x leading-5" }, { in: "border-t", add: "border-y" }])).toBe(file.replace("flex text-sm border-t", "flex text-x leading-5 border-t border-y"))
  })
  it("throw when the marker is on no line or several, or the class to swap is missing", () => {
    expect(() => applySwaps(file, [{ in: "text-sm", from: "flex", to: "grid" }])).toThrow(/2 lines/)
    expect(() => applySwaps(file, [{ in: "nowhere", add: "x" }])).toThrow(/0 lines/)
    expect(() => applySwaps(file, [{ in: "border-t", from: "bg-muted", to: "bg-x" }])).toThrow(/does not apply/)
  })
})

// Part-by-part parity evidence for the Radix components: for every part (data-slot, or cva()) where
// Shadgentic's Base UI file reads tokens, the same part of the Radix file has every class Shadgentic
// added and none it replaced. Each exception has its reason.
describe("Radix parts read the same tokens as the Base UI parts", () => {
  const EXCEPTIONS: Record<string, string> = {
    "drawer.tsx slot:drawer-popup": "vaul's popup is drawer-content: mapped by hand (mapped.json), checked above",
    "drawer.tsx slot:drawer-swipe-handle": "vaul's handle is an unnamed div in drawer-content: mapped by hand (mapped.json), checked above",
    "progress.tsx slot:progress gap-progress-label-gap": "Radix Progress has no label and value row",
  }
  // Base UI's data-popup-open: state has no Radix counterpart; Radix's open state is data-open:, which carries the same tokens.
  const baseUiOnly = (c: string) => c.startsWith("data-popup-open:")
  const byPart = (text: string) => {
    const lines = text.split("\n")
    const a = anchors(lines)
    const parts = new Map<string, string[]>()
    lines.forEach((l, i) => {
      const k = a[i]?.replace(/\/.*$/, "")
      if (k) parts.set(k, [...(parts.get(k) ?? []), ...classes(l)])
    })
    return parts
  }
  it("for every part that reads tokens, apart from the recorded exceptions", () => {
    const lock = JSON.parse(readFileSync(join(repo, "packages/specification/upstream.lock.json"), "utf8")) as { upstreams: { id: string; files: { local: { path: string } }[] }[] }
    const shadcn = lock.upstreams.find((u) => u.id === "shadcn-ui")!
    const found: string[] = []
    let compared = 0
    for (const [name, radix] of Object.entries(generate().files)) {
      const entry = shadcn.files.find((f) => f.local.path === `apps/website/src/components/ui/${name}`)!
      const [base, ours, target] = [byPart(pinnedUpstream(repo, entry)), byPart(readFileSync(join(repo, entry.local.path), "utf8")), byPart(radix)]
      for (const [part, o] of ours) {
        const added = minus(o, base.get(part) ?? []).filter((c) => !baseUiOnly(c))
        if (!added.length) continue
        compared++
        const t = target.get(part)
        if (!t) {
          found.push(`${name} ${part}`)
          continue
        }
        for (const c of added) if (!t.includes(c)) found.push(`${name} ${part} ${c}`)
        for (const c of minus(base.get(part) ?? [], o)) if (t.includes(c) && !o.includes(c)) found.push(`${name} ${part} still ${c}`)
      }
    }
    expect(compared).toBeGreaterThan(190)
    expect(found.sort()).toEqual(Object.keys(EXCEPTIONS).sort())
  })
})
