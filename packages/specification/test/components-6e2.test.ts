import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode } from "../src/code/component-code.ts"
import { ALERT_DIALOG_FIXED_PROPS, alertDialogCodeReport, alertDialogFigmaReport, alertDialogScenarios, alertDialogTree, loadAlertDialogCode } from "../src/components/alert-dialog.ts"
import { dialogCodeReport, dialogFigmaReport, dialogScenarios, loadDialogCode } from "../src/components/dialog.ts"
import { drawerCodeReport, drawerFigmaReport, drawerScenarios, loadDrawerCode } from "../src/components/drawer.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadSheetCode, sheetCodeReport, sheetFigmaReport, sheetScenarios } from "../src/components/sheet.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()

describe("upstream, primitives and Base UI", () => {
  it("verifies the four lock entries", () => {
    for (const n of ["dialog", "alert-dialog", "sheet", "drawer"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved], n).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("Sheet wraps Base UI Dialog directly, Alert Dialog its own primitive, Drawer Base UI Drawer (not vaul)", () => {
    expect(ui("sheet")).toContain('from "@base-ui/react/dialog"')
    expect(ui("sheet")).not.toContain("@/components/ui/dialog")
    expect(ui("alert-dialog")).toContain('from "@base-ui/react/alert-dialog"')
    expect(ui("drawer")).toContain('from "@base-ui/react/drawer"')
    expect(ui("drawer")).not.toContain("vaul")
  })

  it("Base UI AlertDialog omits modal and pointer dismissal; the drawer popup declares the swipe attributes", () => {
    expect(readFileSync(join(base, "alert-dialog/root/AlertDialogRoot.d.ts"), "utf8")).toMatch(/Omit<DialogRoot\.Props<Payload>, 'modal' \| 'disablePointerDismissal'/)
    const popup = readFileSync(join(base, "drawer/popup/DrawerPopupDataAttributes.d.ts"), "utf8")
    for (const a of ["data-swipe-direction", "data-swiping", "data-nested-drawer-open", "data-open", "data-closed"]) expect(popup).toContain(`"${a}"`)
  })
})

describe("evaluator capability: ::after read as a part", () => {
  it("reads an element's after: declarations as the pseudo part", async () => {
    const cls = ["after:block", "after:h-1", "after:w-24", "after:bg-muted"]
    const code = await componentCode(repo, [cls], undefined, { composition: true })
    const m = code.elements({ tag: "div", classes: [], children: [{ part: "part.host", tag: "div", classes: cls, pseudo: { after: "part.bar" } }] }, { dark: false, dir: "ltr" } as CodeState)
    expect([(m.get("part.bar|height")?.value as Obj).px, (m.get("part.bar|width")?.value as Obj).px, m.get("part.host|height")?.value]).toEqual([4, 96, undefined])
  })
})

describe("code parity", () => {
  it("dialog, alert dialog and sheet match fully; the close, action and cancel buttons equal standalone Buttons", async () => {
    const dialog = await loadDialogCode(repo)
    const alert = await loadAlertDialogCode(repo)
    const sheet = await loadSheetCode(repo)
    expect(distinct(dialogCodeReport(loadComponentInputs(root, "dialog"), dialog))).toEqual([])
    expect(distinct(alertDialogCodeReport(loadComponentInputs(root, "alert-dialog"), alert))).toEqual([])
    expect(distinct(sheetCodeReport(loadComponentInputs(root, "sheet"), sheet))).toEqual([])
    expect((dialogScenarios(dialog).values as Obj[]).map((v) => v.status)).toEqual(["match", "match"])
    const buttons = alertDialogScenarios(alert).values as Obj[]
    expect([buttons.length, buttons.every((v) => v.status === "match")]).toEqual([49, true])
  })

  it("alert dialog: the Cancel button's variant and size change no compared value (fixed props)", async () => {
    const code = await loadAlertDialogCode(repo)
    expect(alertDialogCodeReport(loadComponentInputs(root, "alert-dialog"), code).fixedProps).toEqual(ALERT_DIALOG_FIXED_PROPS)
    const compared = ["part.backdrop", "part.popup", "part.header", "part.media", "part.icon", "part.title", "part.description", "part.footer"]
    for (const size of ["default", "sm"])
      for (const dark of [false, true]) {
        const values = (variant: string, cancelSize: string) => {
          const m = code.elements(alertDialogTree(code, { open: true, size, header: true, media: true, title: true, description: true, footer: true, action: true, cancel: true, cancelVariant: variant, cancelSize }), { dark, dir: "ltr" } as CodeState)
          return JSON.stringify([...m].filter(([k]) => compared.some((p) => k.startsWith(`${p}|`))).sort())
        }
        const reference = values("outline", "default")
        for (const v of code.variants) for (const z of code.sizes) expect(values(v, z), `${size} ${dark} ${v} ${z}`).toBe(reference)
      }
  })

  it("sheet: left and right sides use physical inline borders (unchanged in right-to-left documents)", async () => {
    const v = sheetScenarios(await loadSheetCode(repo)).values as Obj[]
    const one = '{"kind":"length","px":1}'
    const of = (side: string, dir: string) => v.find((x) => x.side === side && x.dir === dir)!
    expect([of("right", "ltr").left, of("right", "rtl").left, of("left", "rtl").right, of("bottom", "ltr").top, of("top", "ltr").bottom]).toEqual([one, one, one, one, one])
  })

  it("drawer: only the handle bar's full radius is unverified; the bar follows the swipe axis", async () => {
    const code = await loadDrawerCode(repo)
    expect(distinct(drawerCodeReport(loadComponentInputs(root, "drawer"), code))).toEqual(["part.handle-bar radius unverified"])
    const v = drawerScenarios(code).values as Obj[]
    const bar = (d: string) => v.find((x) => x.scenario === "border and handle by direction" && x.direction === d && x.dir === "ltr")!.bar
    expect([bar("down"), bar("left")]).toEqual([['{"kind":"length","px":96}', '{"kind":"length","px":4}'], ['{"kind":"length","px":4}', '{"kind":"length","px":96}']])
  })

  it("memoized and uncached evaluations are identical", async () => {
    for (const [load, report, name] of [[loadDialogCode, dialogCodeReport, "dialog"], [loadAlertDialogCode, alertDialogCodeReport, "alert-dialog"], [loadSheetCode, sheetCodeReport, "sheet"], [loadDrawerCode, drawerCodeReport, "drawer"]] as const) {
      const code = await (load as (r: string) => Promise<any>)(repo)
      const inputs = loadComponentInputs(root, name)
      expect(JSON.stringify((report as any)(inputs, code)), name).toBe(JSON.stringify((report as any)(inputs, code, { memoize: false })))
    }
  }, 120_000)
})

describe("Figma parity", () => {
  it("dialog and alert dialog: padding drawn on the children and the alert dialog's sm header gap are covered by approved deviations; ring and title weight match the contract", () => {
    const common = ["part.popup padding-inline-end deviation", "part.popup padding-inline-start deviation"]
    const pending = (r: { issues: { part: string; property: string; value: string; note?: string; assignments: number }[] }) => r.issues.filter((i) => i.value !== "match-by-value").map((i) => [i.part, i.property, i.note, i.assignments])
    const dialog = dialogFigmaReport(loadComponentInputs(root, "dialog"))
    const alertDialog = alertDialogFigmaReport(loadComponentInputs(root, "alert-dialog"))
    expect(distinct(dialog)).toEqual(common)
    expect(distinct(alertDialog)).toEqual(["part.header gap deviation", ...common].sort())
    expect(dialog.value).toEqual({ "deviation": 32, "match-by-value": 188 })
    expect(pending(dialog)).toEqual([
      ["part.popup", "padding-inline-end", "dev.dialog-popup-padding-inline-end", 16],
      ["part.popup", "padding-inline-start", "dev.dialog-popup-padding-inline-start", 16],
    ])
    expect(alertDialog.value).toEqual({ "deviation": 24, "match-by-value": 160 })
    expect(pending(alertDialog)).toEqual([
      ["part.header", "gap", "dev.alert-dialog-header-gap-sm", 8],
      ["part.popup", "padding-inline-end", "dev.alert-dialog-popup-padding-inline-end", 8],
      ["part.popup", "padding-inline-start", "dev.alert-dialog-popup-padding-inline-start", 8],
    ])
  })

  it("sheet and drawer: Figma matches the contract (popover background, font-medium title)", () => {
    for (const r of [sheetFigmaReport(loadComponentInputs(root, "sheet")), drawerFigmaReport(loadComponentInputs(root, "drawer"))]) {
      expect(distinct(r)).toEqual([])
    }
  })

  it("captures without anatomy problems (DrawerHeader's align start is platform-only), deterministic reports", () => {
    for (const [f, n] of [[dialogFigmaReport, "dialog"], [alertDialogFigmaReport, "alert-dialog"], [sheetFigmaReport, "sheet"], [drawerFigmaReport, "drawer"]] as const) {
      const r = f(loadComponentInputs(root, n))
      expect([r.observationScope.coverage.complete, r.anatomy.problems], n).toEqual([n !== "drawer", []])
      expect(JSON.stringify(f(loadComponentInputs(root, n)))).toBe(JSON.stringify(r))
    }
  })
})
