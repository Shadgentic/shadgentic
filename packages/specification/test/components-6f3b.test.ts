import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { BUTTON_SOURCE } from "../src/components/input-group.ts"
import { BUBBLE_SOURCE, MESSAGE_SOURCE } from "../src/components/message.ts"
import { loadMessageScrollerCode, MESSAGE_SCROLLER_DESCENDANTS, MESSAGE_SCROLLER_FIXED_PARTS, MESSAGE_SCROLLER_PACKAGES, MESSAGE_SCROLLER_PROPERTIES, MESSAGE_SCROLLER_SOURCES, messageScrollerCodeReport, messageScrollerFigmaReport, messageScrollerTree, type MessageScrollerShape } from "../src/components/message-scroller.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const site = join(repo, "apps/website")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const file = (p: string) => readFileSync(join(site, "src", p), "utf8")
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex")
const lock = (path: string) => (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === path)!
const counts = (r: { issues: { part: string; property: string; value: string; assignments: number }[] }) =>
  Object.fromEntries([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort().map((k) => [k, r.issues.filter((i) => `${i.part} ${i.property} ${i.value}` === k).reduce((n, i) => n + i.assignments, 0)]))
const value = (m: Map<string, any>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const BASE: MessageScrollerShape = { variant: "secondary", size: "icon-sm", direction: "end", active: true, focus: false }
const LIGHT = { dark: false, dir: "ltr" } as CodeState

describe("upstream, package and implementation relationships", () => {
  it("locks message-scroller.tsx as reproduced, installed identically (through the CLI's import and icon transforms) and untouched", () => {
    const l = lock("apps/website/src/components/ui/message-scroller.tsx")
    expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, true])
    const imports = [...file("components/ui/message-scroller.tsx").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "@shadcn/react/message-scroller", "cn", "@/components/ui/button", "lucide-react"])
    expect(file("components/ui/message-scroller.tsx")).not.toMatch(/dangerouslySetInnerHTML|innerHTML|eval\(|new Function/)
  })

  it("uses the pinned @shadcn/react 0.3.1, whose Message Scroller build is the release's (static compatibility; 4aaea19 is absent, DSC-163)", () => {
    expect(JSON.parse(readFileSync(join(site, "package.json"), "utf8")).dependencies["@shadcn/react"]).toBe("0.3.1")
    const dist = join(site, "node_modules/@shadcn/react/dist/message-scroller")
    // The 0.3.1 release build (63c1308d); the pin's build differs in index.js only (4aaea19), with the same type declarations.
    expect([sha(join(dist, "index.js")), sha(join(dist, "index.d.ts"))]).toEqual(["a0a555266de7231251d0e346b4c8dd9316d36564c49f178dc42f858e9c74c97a", "c52ebd5d88d2f32245805e029d5cb8fa86662557c76500bdb060c90b32de1043"])
    expect(MESSAGE_SCROLLER_PACKAGES).toEqual(["@shadcn/react"])
  })

  it("renders the buttons as Button (through the primitive's render prop) and composes no chat component", () => {
    const text = file("components/ui/message-scroller.tsx")
    expect(text).toContain("render={render ?? <Button variant={variant} size={size} />}")
    expect(text).not.toMatch(/@\/components\/ui\/(message|bubble|marker|scroll-area)"/)
    expect(MESSAGE_SCROLLER_SOURCES).toEqual([BUTTON_SOURCE, MESSAGE_SOURCE, BUBBLE_SOURCE])
  })
})

describe("code parity", () => {
  it("compares both directions and every combination of active, hovered and focused; every compared value matches", async () => {
    const r = messageScrollerCodeReport(loadCodeInputs(root, "message-scroller"), await loadMessageScrollerCode(repo)) as Obj
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([64, 736])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({})
    // Button-owned values equal Button everywhere; the outline, ghost and destructive variants keep dark: colors (DSC-162).
    expect((r.representative as Obj).values.map((v: Obj) => `${v.dark ? "dark" : "light"} ${v.status}`)).toEqual(["light same", "light same", "light same", "light same", "dark same", "dark differs", "dark same", "dark differs", "light same", "dark same"])
    expect(new Set(((r.representative as Obj).values[7].differing as string[]).map((d) => d.split("/")[0]))).toEqual(new Set(["outline", "ghost", "destructive"]))
  }, 120_000)

  it("leaves exactly the scroll-driven fade and the right-to-left translation unsupported", async () => {
    const code = await loadMessageScrollerCode(repo)
    expect(code.unsupportedSelectors).toEqual([".rtl\\:translate-x-1\\/2:where(:dir(rtl), [dir=\"rtl\"], [dir=\"rtl\"] *)", "@supports (animation-timeline: scroll()) .scroll-fade-b", "@supports not (animation-timeline: scroll()) .scroll-fade-b"])
  })

  it("merges the scroller's colors over the Button variant and reads the inactive button as transparent without pointer events", async () => {
    const code = await loadMessageScrollerCode(repo)
    const m = (s: Partial<MessageScrollerShape>, state: Partial<CodeState> = {}) => code.elements(messageScrollerTree(code, { ...BASE, ...s }), { ...LIGHT, ...state } as CodeState)
    expect(code.scrollButton("secondary", "icon-sm")).not.toContain("bg-secondary")
    expect([value(m({}), "part.button|opacity"), value(m({ active: false }), "part.button|opacity")]).toEqual([JSON.stringify({ kind: "percent", p: 100 }), JSON.stringify({ kind: "percent", p: 0 })])
    expect([value(m({}), "part.button|pointer-events"), value(m({ active: false }), "part.button|pointer-events")]).toEqual(["null", JSON.stringify({ kind: "keyword", k: "none" })])
    expect(value(m({ direction: "start" }), "part.button|background-color")).toBe(value(m({}), "part.button|background-color"))
    expect((m({}).get("part.content|gap")?.value as { px?: number } | undefined)?.px).toBe(24)
  })

  it("holds every optional part present: removing one changes no compared value of another part (exhaustive independence test)", async () => {
    const code = await loadMessageScrollerCode(repo)
    const diff = (a: Map<string, unknown>, b: Map<string, unknown>, removed: string[]) => [...a.keys()].filter((k) => !removed.some((r) => k.startsWith(`${r}|`)) && JSON.stringify(a.get(k)) !== JSON.stringify(b.get(k)))
    let checked = 0
    for (const direction of ["start", "end"])
      for (let mask = 0; mask < 4; mask++)
        for (const dark of [false, true])
          for (const dir of ["ltr", "rtl"])
            for (const hover of [false, true]) {
              const shape: MessageScrollerShape = { ...BASE, direction, active: !!(mask & 1), focus: !!(mask & 2) }
              const s = { dark, dir, hover } as CodeState
              const full = code.elements(messageScrollerTree(code, shape), s)
              for (const { id } of MESSAGE_SCROLLER_FIXED_PARTS) {
                const removed = [id, ...(MESSAGE_SCROLLER_DESCENDANTS[id] ?? [])]
                expect(diff(full, code.elements(messageScrollerTree(code, { ...shape, absent: new Set([id]) }), s), removed), `${id} ${JSON.stringify(shape)}`).toEqual([])
                checked++
              }
            }
    expect(checked).toBe(64 * 3)
    expect(MESSAGE_SCROLLER_PROPERTIES.every(([p]) => ["part.content", "part.button", "part.icon"].includes(p))).toBe(true)
  }, 120_000)
})

describe("Figma", () => {
  const entries = () => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === "sg.component.message-scroller")

  it("binds all five components; MessageScrollerViewport's position and Show Fade are platform-only under the approved deviation (DSC-161)", () => {
    expect(entries().map((c) => c.set.name)).toEqual(["MessageScroller", "MessageScrollerViewport", "MessageScrollerContent", "MessageScrollerItem", "MessageScrollerButton"])
    const viewport = entries().find((c) => c.set.name === "MessageScrollerViewport")!
    expect((viewport.platformOnly as Obj[]).map((p) => `${p.property}=${p.option ?? ""} ${p.deviation}`)).toEqual(["position=end dev.message-scroller-viewport-illustrations", "position=start dev.message-scroller-viewport-illustrations", "Show Fade= dev.message-scroller-viewport-illustrations"])
    expect((viewport.deviations as Obj[]).map((d) => `${d.id} ${d.kind} ${d.status} ${d.approval.evidence.url}`)).toEqual(["dev.message-scroller-viewport-illustrations simulation approved https://github.com/matmac/shadgentic/pull/82#pullrequestreview-6187621420"])
    expect(entries().filter((c) => c.set.name !== "MessageScrollerViewport" && (c.platformOnly || c.deviations))).toEqual([])
    const button = entries().find((c) => c.set.name === "MessageScrollerButton")!
    expect((button.properties as Obj[]).map((p) => [p.figma.name, p.transform.name, p.target])).toEqual([["direction", "value-map", { prop: "prop.direction" }], ["state", "state-as-variant", { states: ["state.hover"] }]])
    expect((button.notRepresented as Obj[]).map((n) => n.ref)).toContain("state.active")
  })

  it("reports capture completeness, decoding and comparison coverage separately, and no difference (the dark hover, DSC-159, resolved)", () => {
    const r = messageScrollerFigmaReport(loadComponentInputs(root, "message-scroller")) as Obj
    expect((r.observationScope.sets as Obj[]).every((x) => x.completeness.cartesian && x.completeness.unresolvedVariables === 0)).toBe(true)
    expect((r.observationScope.sets as Obj[]).reduce((n, x) => n + x.completeness.variants, 0)).toBe(10)
    // Capture is complete; decoding is not: the viewport's variants carry platform-only options (approved deviation), so they decode to nothing canonical.
    expect([r.observationScope.coverage.observations, r.observationScope.coverage.complete, r.observationScope.coverage.incomplete, r.observationScope.coverage.comparisons, r.observationScope.coverage.unverifiedComparisons]).toEqual([18, false, ["MessageScrollerViewport: 2 variant(s) not decoded", "2 unsupported option(s)"], 82, 0])
    expect(r.anatomy.problems).toEqual([])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({
      "part.button foreground-color unsupported": 8,
      "part.button opacity unsupported": 8,
      "part.button pointer-events unsupported": 8,
    })
  })
})
