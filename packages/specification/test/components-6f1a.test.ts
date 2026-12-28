import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { BUBBLE_SOURCES, bubbleCodeReport, bubbleFigmaReport, bubbleTree, loadBubbleCode } from "../src/components/bubble.ts"
import { loadMarkerCode, MARKER_SOURCES, markerCodeReport, markerFigmaReport, markerTree } from "../src/components/marker.ts"
import { BUBBLE_SOURCE, loadMessageCode, MESSAGE_SOURCES, messageCodeReport, messageFigmaReport, messageScenarios, messageTree } from "../src/components/message.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const site = join(repo, "apps/website")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(site, `src/components/ui/${n}.tsx`), "utf8")
const lock = (path: string) => (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === path)!
const counts = (r: { issues: { part: string; property: string; value: string; assignments: number }[] }) =>
  Object.fromEntries([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort().map((k) => [k, r.issues.filter((i) => `${i.part} ${i.property} ${i.value}` === k).reduce((n, i) => n + i.assignments, 0)]))
const LIGHT = { dark: false, dir: "ltr" } as CodeState
const px = (m: Map<string, any>, k: string) => (m.get(k)?.value?.kind === "length" ? m.get(k).value.px : undefined)

describe("upstream and dependencies", () => {
  it("locks Message, Bubble and Marker as reproduced, installed identically and untouched; they import only installed packages (no new dependency)", () => {
    for (const n of ["message", "bubble", "marker"]) {
      const l = lock(`apps/website/src/components/ui/${n}.tsx`)
      expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256, l.install.expectedSha256 === installedSha(l)]).toEqual(["verified", "identical", "untouched", 0, true, true])
    }
    const imports = (n: string) => [...ui(n).matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports("message")).toEqual(["react", "cn"])
    expect(imports("bubble")).toEqual(["react", "@base-ui/react/merge-props", "@base-ui/react/use-render", "class-variance-authority", "cn"])
    expect(imports("marker")).toEqual(["react", "@base-ui/react/merge-props", "@base-ui/react/use-render", "class-variance-authority", "cn"])
  })

  it("keeps the three identities independent: none of the modules imports another, and the evidence keys reflect the one composition read", () => {
    for (const n of ["message", "bubble", "marker"]) expect(ui(n)).not.toMatch(/@\/components\/ui\/(message|bubble|marker)/)
    expect([MESSAGE_SOURCES, BUBBLE_SOURCES, MARKER_SOURCES]).toEqual([[BUBBLE_SOURCE], [], []])
  })
})

describe("shared evaluator extensions (Step 6f-1a)", () => {
  it("lets a more specific padding shorthand override an element's own logical paddings, and keeps rule order otherwise", async () => {
    const code = await componentCode(repo, [["*:data-[slot=x]:p-0"], ["px-3", "py-2"], ["p-4", "px-3"]])
    const tree = (parent: string[], child: string[]): ElementSpec => ({ tag: "div", classes: parent, children: [{ part: "part.x", tag: "div", classes: child, attrs: { "data-slot": "x" } }] })
    const a = code.elements(tree(["*:data-[slot=x]:p-0"], ["px-3", "py-2"]), LIGHT)
    expect([px(a, "part.x|padding-inline-start"), px(a, "part.x|padding-inline-end"), px(a, "part.x|padding-block")]).toEqual([0, 0, 0])
    const b = code.elements(tree([], ["p-4", "px-3"]), LIGHT)
    expect([px(b, "part.x|padding-inline-start"), px(b, "part.x|padding-block")]).toEqual([12, 16])
  })

  it("reads dark child rules (dark:*:…) on the child in dark mode only", async () => {
    const code = await componentCode(repo, [["*:data-[slot=x]:p-1", "dark:*:data-[slot=x]:p-2"]])
    const tree: ElementSpec = { tag: "div", classes: ["*:data-[slot=x]:p-1", "dark:*:data-[slot=x]:p-2"], children: [{ part: "part.x", tag: "div", classes: [], attrs: { "data-slot": "x" } }] }
    expect(code.unsupportedSelectors).toEqual([])
    expect([px(code.elements(tree, LIGHT), "part.x|padding-block"), px(code.elements(tree, { ...LIGHT, dark: true }), "part.x|padding-block")]).toEqual([4, 8])
  })
})

describe("Message", () => {
  it("matches every compared value over both alignments and every combination of the avatar, header and footer; the avatar's full radius stays unverified", async () => {
    const r = messageCodeReport(loadCodeInputs(root, "message"), await loadMessageCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([64, 704])
    expect(counts(r)).toEqual({ "part.avatar radius unverified": 32 })
  })

  it("drops the header's and footer's inset only beside a ghost Bubble; MessageGroup stacks messages 8 px apart", async () => {
    const values = messageScenarios(await loadMessageCode(repo)).values as Obj[]
    expect(values[0]).toEqual({ scenario: "MessageGroup stacks messages", gap: { kind: "length", px: 8 } })
    expect(values.slice(1).map((v) => [v.scenario, v.header.start.px, v.footer.end.px])).toEqual([
      ["header and footer beside a default Bubble (start)", 12, 12],
      ["header and footer beside a default Bubble (end)", 12, 12],
      ["header and footer beside a ghost Bubble (start)", 0, 0],
      ["header and footer beside a ghost Bubble (end)", 0, 0],
    ])
  })

  it("renders the header and footer inside the content, which is always present", async () => {
    const code = await loadMessageCode(repo)
    const t = messageTree(code, { align: "end", avatar: true, header: true, footer: true })
    expect(t.attrs).toEqual({ "data-slot": "message", "data-align": "end" })
    expect(t.children!.map((c) => c.part)).toEqual(["part.avatar", "part.content"])
    expect(t.children![1]!.children!.map((c) => c.part)).toEqual(["part.header", "part.footer"])
  })
})

describe("Bubble", () => {
  it("compares every variant, alignment and reactions placement; differences are only the recorded ones", async () => {
    const r = bubbleCodeReport(loadCodeInputs(root, "bubble"), await loadBubbleCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([448, 6720])
    expect(counts(r)).toEqual({
      // The ghost variant's rounded-none is a unitless 0 (as for Tabs).
      "part.content radius unverified": 64,
      "part.reactions radius unverified": 224,
    })
    // Muted, outline and ghost content inherit the conversation's text color (the contract's inherit keyword).
    // DSC-138 resolved: the destructive fill's token aliases the alpha destructive tokens the code mixes.
    expect(r.value).toEqual({ inheritance: 192, "match-by-value": 6240, unverified: 288 })
  })

  it("draws the ghost variant without surface or padding, and the dark destructive fill at 20 %", async () => {
    const code = await loadBubbleCode(repo)
    const at = (variant: string, s: CodeState) => code.elements(bubbleTree(code, { variant, align: "start", reactions: false, side: "bottom", reactionsAlign: "end" }), s)
    const ghost = at("ghost", LIGHT)
    expect([px(ghost, "part.content|padding-inline-start"), px(ghost, "part.content|padding-inline-end"), px(ghost, "part.content|padding-block")]).toEqual([0, 0, 0])
    const alpha = (m: Map<string, any>) => m.get("part.content|background-color")?.value?.color?.alpha
    expect([alpha(at("destructive", LIGHT)), alpha(at("destructive", { ...LIGHT, dark: true }))]).toEqual([0.1, 0.2])
  })
})

describe("Marker", () => {
  it("matches every compared value of every variant with and without the icon; the separator's ::before mirrors its ::after", async () => {
    const code = await loadMarkerCode(repo)
    const r = markerCodeReport(loadCodeInputs(root, "marker"), code)
    expect([r.coverage.assignments, r.value]).toEqual([24, { "match-by-value": 148 }])
    expect((r.representative as Obj).values.map((v: Obj) => v.mirrored)).toEqual([true, true, true])
    expect(markerTree(code, { variant: "separator", icon: false }).pseudo).toEqual({ after: "part.rule" })
    expect(markerTree(code, { variant: "default", icon: false }).pseudo).toBeUndefined()
  })
})

describe("Figma", () => {
  const entries = (contract: string) => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === contract)
  const REVIEW = "https://github.com/matmac/shadgentic/pull/71#pullrequestreview-6168542429"

  it("binds every set but the group compositions; options depicting compositions or consumer classes are platform-only under approved deviations (DSC-140)", () => {
    expect(["sg.component.message", "sg.component.bubble", "sg.component.marker"].map((c) => entries(c).map((e) => e.set.name))).toEqual([
      ["Message", "MessageAvatar", "MessageContent", "MessageHeader", "MessageFooter"],
      ["Bubble", "BubbleReactions"],
      ["Marker", "MarkerIcon", "MarkerContent"],
    ])
    const platformOnly = ["sg.component.message", "sg.component.bubble", "sg.component.marker"].flatMap((c) => entries(c).flatMap((e) => (e.platformOnly ?? []).map((p: Obj) => `${e.set.name} ${p.property}=${p.option} ${p.deviation}`)))
    expect(platformOnly).toEqual([
      "MessageHeader variant=ghost dev.message-composition-depictions",
      "MessageFooter variant=ghost dev.message-composition-depictions",
      "BubbleReactions content=button dev.bubble-example-compositions",
      "Marker layout=column dev.marker-consumer-styles",
      "MarkerContent style=shimmer dev.marker-consumer-styles",
      "MarkerContent style=link dev.marker-consumer-styles",
    ])
    const devs = ["sg.component.message", "sg.component.bubble", "sg.component.marker"].flatMap((c) => entries(c).flatMap((e) => e.deviations ?? []))
    expect(new Set(devs.map((d: Obj) => `${d.id} ${d.kind} ${d.status} ${d.approval.evidence.url}`))).toEqual(
      new Set(["dev.message-composition-depictions", "dev.bubble-example-compositions", "dev.marker-consumer-styles"].map((id) => `${id} simulation approved ${REVIEW}`)),
    )
  })

  it("matches the bound sets; Bubble's differences are the destructive text's and fill's sRGB clip, inheritance and the ghost border", () => {
    expect(counts(messageFigmaReport(loadComponentInputs(root, "message")))).toEqual({ "part.root font-size unsupported": 16, "part.root line-height unsupported": 16 })
    expect(counts(bubbleFigmaReport(loadComponentInputs(root, "bubble")))).toEqual({
      "part.content background-color approximation": 16,
      "part.content border-color not-represented": 16,
      "part.content foreground-color approximation": 16,
      "part.content foreground-color inheritance": 48,
    })
    const marker = markerFigmaReport(loadComponentInputs(root, "marker"))
    expect([marker.coverage.comparisons, marker.value]).toEqual([146, { "match-by-value": 146 }])
  })
})
