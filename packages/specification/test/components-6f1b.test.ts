import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { selectorAlternatives, type CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import { ATTACHMENT_FIXED_PARTS, ATTACHMENT_SOURCES, attachmentCodeReport, attachmentFigmaReport, attachmentTree, loadAttachmentCode, type AttachmentShape } from "../src/components/attachment.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { COLLAPSIBLE_SOURCE, loadTraceCode, TRACE_FIXED_PARTS, TRACE_SOURCES, traceCodeReport, traceFigmaReport, traceTree, type TraceShape } from "../src/components/trace.ts"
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
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]
/** The compared values of every part but `except`. */
const others = (m: Map<string, unknown>, ...except: string[]) => JSON.stringify([...m].filter(([k]) => !except.some((e) => k.startsWith(`${e}|`))))

describe("upstream and implementation relationships", () => {
  it("locks Attachment and Trace as reproduced, installed identically (through the CLI's import and icon transforms) and untouched; no new dependency", () => {
    for (const n of ["attachment", "trace"]) {
      const l = lock(`apps/website/src/components/ui/${n}.tsx`)
      expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, true])
    }
    const imports = (n: string) => [...ui(n).matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports("attachment")).toEqual(["react", "@base-ui/react/merge-props", "@base-ui/react/use-render", "class-variance-authority", "cn", "@/components/ui/button"])
    expect(imports("trace")).toEqual(["react", "cn", "@/components/ui/collapsible", "lucide-react"])
  })

  it("composes Button (Attachment's action) and Collapsible (Trace's steps) and nothing of Message, Bubble or Marker; both are in the evidence keys", () => {
    expect(ui("attachment")).toMatch(/<Button\s+data-slot="attachment-action"\s+variant=\{variant \?\? "ghost"\}\s+size=\{size\}/)
    expect(ui("trace")).toMatch(/<Collapsible\s+data-slot="trace-collapsible"/)
    for (const n of ["attachment", "trace"]) expect(ui(n)).not.toMatch(/ui\/(message|bubble|marker)"/)
    expect([ATTACHMENT_SOURCES, TRACE_SOURCES]).toEqual([["apps/website/src/components/ui/button.tsx"], [COLLAPSIBLE_SOURCE]])
  })

  it("reads the escaped comma of a class name as part of the class, not as a selector list separator (DSC-143)", () => {
    expect(selectorAlternatives(".has-\\[\\>a\\,\\>button\\]\\:hover\\:bg-muted\\/50:has( > a,  > button):hover")).toEqual([".has-\\[\\>a\\,\\>button\\]\\:hover\\:bg-muted\\/50:has( > a,  > button):hover"])
  })
})

describe("Attachment", () => {
  it("compares every state, size, orientation and media variant over the media, icon, content and trigger; everything matches, the error colors read their tokens (DSC-141)", async () => {
    const r = attachmentCodeReport(loadCodeInputs(root, "attachment"), await loadAttachmentCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([3840, 48480])
    expect(counts(r)).toEqual({})
    expect(r.unsupportedSelectors.some((s: string) => s.includes(":focus-within"))).toBe(true)
    // The hover fill with a direct link or button child stays unsupported (:has()), listed whole (DSC-143).
    expect(r.unsupportedSelectors).toContain(".has-\\[\\>a\\,\\>button\\]\\:hover\\:bg-muted\\/50:has( > a,  > button):hover")
    expect((r.representative as Obj).values.map((v: Obj) => v.status)).toEqual(["same", "same", "same", "same"])
  })

  it("pads an attachment with media by the media's rule even when it holds content (DSC-144)", async () => {
    const code = await loadAttachmentCode(repo)
    const pad = (size: string, media: boolean, content: boolean) => {
      const m = code.elements(attachmentTree(code, { state: "done", size, orientation: "horizontal", mediaVariant: "icon", media, icon: media, content, trigger: false }), LIGHT)
      return [px(m, "part.root|padding-inline-start"), px(m, "part.root|padding-block")]
    }
    expect([pad("default", true, true), pad("default", false, true), pad("sm", true, true), pad("sm", false, true), pad("xs", true, true), pad("xs", false, true)]).toEqual([[8, 8], [10, 8], [6, 6], [8, 6], [4, 4], [6, 4]])
  })

  it("holds the title, description, actions and action present: removing one changes no compared value of another part (exhaustive independence test)", async () => {
    const code = await loadAttachmentCode(repo)
    expect(ATTACHMENT_FIXED_PARTS.map((p) => p.id)).toEqual(["part.title", "part.description", "part.actions", "part.action"])
    const key = { "part.title": "title", "part.description": "description", "part.actions": "actions", "part.action": "action" } as const
    let checked = 0
    for (const state of ["idle", "uploading", "processing", "error", "done"])
      for (const size of ["default", "sm", "xs"])
        for (const orientation of ["horizontal", "vertical"])
          for (const mediaVariant of ["icon", "image"])
            for (const mask of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
              for (const dark of [false, true])
                for (const dir of ["ltr", "rtl"]) {
                  const shape: AttachmentShape = { state, size, orientation, mediaVariant, media: !!(mask & 1), icon: !!(mask & 2), content: !!(mask & 4), trigger: !!(mask & 8) }
                  const s = { dark, dir } as CodeState
                  const full = code.elements(attachmentTree(code, shape), s)
                  for (const [part, k] of Object.entries(key)) {
                    // The action sits in the actions: removing the actions removes it too.
                    const removed = part === "part.actions" ? [part, "part.action"] : [part]
                    expect(others(code.elements(attachmentTree(code, { ...shape, [k]: false }), s), ...removed), `${part} ${JSON.stringify(shape)}`).toBe(others(full, ...removed))
                    checked++
                  }
                }
    expect(checked).toBe(3840 * 4)
  }, 120_000)
})

describe("Trace", () => {
  it("compares every status, open or closed, hovered or not and focused or not; differences are only the physical content paddings in right-to-left documents (DSC-142)", async () => {
    const r = traceCodeReport(loadCodeInputs(root, "trace"), await loadTraceCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([1024, 8192])
    expect(counts(r)).toEqual({ "part.content padding-inline-end mismatch": 64, "part.content padding-inline-start mismatch": 64 })
    expect(r.issues.filter((i: Obj) => i.value === "mismatch").every((i: Obj) => i.examples.every((e: string) => e.includes("/rtl/")))).toBe(true)
    // The line colors inside a hovered link or button stay unsupported (an ancestor context), listed whole (DSC-143).
    expect(r.unsupportedSelectors).toEqual(expect.arrayContaining([
      ":where(:is(a:hover, button:hover)) .in-\\[a\\:hover\\,button\\:hover\\]\\:text-foreground",
      ':where(:is(a:hover, button:hover)) .data-\\[status\\=error\\]\\:in-\\[a\\:hover\\,button\\:hover\\]\\:text-destructive[data-status="error"]',
    ]))
  })

  it("renders a collapsible step's line in its trigger, the content only while open, and colors the trigger destructive when its line failed", async () => {
    const code = await loadTraceCode(repo)
    const shape: TraceShape = { status: "error", open: false, focus: false, collapsible: true, trigger: true, chevron: true, content: true }
    expect(partsOf(traceTree(code, shape))).toEqual(["part.root", "part.collapsible", "part.trigger", "part.line", "part.icon", "part.title", "part.description", "part.chevron"])
    expect(partsOf(traceTree(code, { ...shape, open: true }))).toContain("part.content")
    const fg = (status: string) => code.elements(traceTree(code, { ...shape, status }), LIGHT).get("part.trigger|foreground-color")?.value
    expect([JSON.stringify(fg("error")) === JSON.stringify(fg("default")), (fg("error") as Obj).color.components[2]]).toEqual([false, 27.325])
  })

  it("holds the icon, title and description present: removing one changes no compared value of another part (exhaustive independence test)", async () => {
    const code = await loadTraceCode(repo)
    expect(TRACE_FIXED_PARTS.map((p) => p.id)).toEqual(["part.icon", "part.title", "part.description"])
    const key = { "part.icon": "icon", "part.title": "title", "part.description": "description" } as const
    let checked = 0
    for (const status of ["default", "running", "error", "pending"])
      for (const mask of [0, 1, 2, 3, 4, 5, 6, 7])
        for (const open of [false, true])
          for (const focus of [false, true])
            for (const hover of [false, true])
              for (const dark of [false, true])
                for (const dir of ["ltr", "rtl"]) {
                  const shape: TraceShape = { status, open, focus, collapsible: !!(mask & 1), trigger: !!(mask & 2), chevron: true, content: !!(mask & 4) }
                  const s = { dark, dir, hover } as CodeState
                  const full = code.elements(traceTree(code, shape), s)
                  for (const [part, k] of Object.entries(key)) {
                    expect(others(code.elements(traceTree(code, { ...shape, [k]: false }), s), part), `${part} ${JSON.stringify(shape)}`).toBe(others(full, part))
                    checked++
                  }
                }
    expect(checked).toBe(1024 * 3)
  }, 120_000)
})

describe("Figma", () => {
  const sets = (contract: string) => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === contract).map((c) => c.set.name)

  it("binds every Attachment and Trace set except AttachmentGroup (composition), with no deviation", () => {
    expect([sets("sg.component.attachment"), sets("sg.component.trace")]).toEqual([
      ["Attachment", "AttachmentMedia"],
      ["Trace", "TraceLine", "TraceTitle", "TraceDescription", "TraceCollapsible", "TraceCollapsibleTrigger", "TraceIcon", "TraceCollapsibleContent"],
    ])
    const entries = (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => ["sg.component.attachment", "sg.component.trace"].includes(c.use.contract))
    expect(entries.filter((c) => c.platformOnly || c.deviations)).toEqual([])
  })

  it("matches the bound sets except the recorded differences (DSC-145; DSC-144 resolved; the line color is its title's, also in right-to-left variants)", () => {
    expect(counts(attachmentFigmaReport(loadComponentInputs(root, "attachment")))).toEqual({
      "part.media foreground-color unsupported": 24,
      "part.media opacity unsupported": 8,
    })
    expect(counts(traceFigmaReport(loadComponentInputs(root, "trace")))).toEqual({
      "part.content foreground-color unsupported": 2,
      "part.line foreground-color approximation": 8,
      "part.trigger foreground-color unverified": 8,
    })
  })
})
