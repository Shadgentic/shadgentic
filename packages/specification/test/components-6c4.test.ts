import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode } from "../src/code/component-code.ts"
import { inputOtpCodeReport, inputOtpFigmaReport, inputOtpScenarios, loadInputOtpCode } from "../src/components/input-otp.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const pkg = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("input-otp/package.json"))
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream and dependency", () => {
  it("verifies the input-otp lock entry, installed identically", () => {
    const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/input-otp.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
  })

  it("reads the input-otp 1.4.2 rendering the adapter describes", () => {
    const p = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"))
    expect([p.version, p.license, p.dependencies ?? {}]).toEqual(["1.4.2", "MIT", {}])
    const source = readFileSync(join(pkg, "dist/index.mjs"), "utf8")
    for (const s of ["data-input-otp-container", "one-time-code", "hasFakeCaret"]) expect(source).toContain(s)
  })
})

describe("cascade capabilities", () => {
  it("reads logical block border widths (border-y) as the block-start width and the top and bottom sides", async () => {
    const code = await componentCode(repo, [["border-y", "border-r"]])
    const m = code.elements({ part: "part.root", tag: "div", classes: ["border-y", "border-r"] }, LTR)
    const px = (k: string) => (m.get(k)?.value as Obj | undefined)?.px
    expect([px("part.root|border-block-start-width"), px("part.root|border-top-width"), px("part.root|border-bottom-width"), px("part.root|border-right-width"), px("part.root|border-left-width")]).toEqual([1, 1, 1, 1, undefined])
  })
})

describe("code parity", () => {
  it("matches every comparison, the container gap included (it reads its token instead of cn-input-otp, DSC-075)", async () => {
    const r = inputOtpCodeReport(loadComponentInputs(root, "input-otp"), await loadInputOtpCode(repo))
    expect(Object.keys(r.value).sort()).toEqual(["match-by-value"])
    expect(r.coverage).toMatchObject({ partCombinations: 4, stateCombinations: 8, assignments: 128 })
  })

  it("memoized and uncached evaluations are identical over the declared scope", async () => {
    const input = loadComponentInputs(root, "input-otp")
    const code = await loadInputOtpCode(repo)
    expect(JSON.stringify(inputOtpCodeReport(input, code))).toBe(JSON.stringify(inputOtpCodeReport(input, code, { memoize: false })))
  })

  it("scenarios: physical corners by position, rounded ends at every length, ungrouped slots and the container gap", async () => {
    const v = inputOtpScenarios(await loadInputOtpCode(repo)).values as Obj[]
    const three = (dir: string) => v.filter((x) => x.scenario === "slot position" && x.slots === 3 && x.dir === dir).map((x) => x.cornerRadii)
    expect(three("ltr")).toEqual([[10, null, null, 10], [null, null, null, null], [null, 10, 10, null]])
    expect(three("rtl")).toEqual(three("ltr"))
    expect(v.filter((x) => x.scenario === "length").map((x) => x.rounded)).toEqual([["0:0", "0:1", "1:0", "1:1"], ["0:0", "0:2", "1:0", "1:2"], ["0:0", "0:3", "1:0", "1:3"]])
    // The container's last child wraps the input: the last ungrouped slot is not :last-child.
    expect(v.filter((x) => x.scenario === "ungrouped slots").map((x) => x.cornerRadii)).toEqual([[10, null, null, 10], [null, null, null, null], [null, null, null, null]])
    expect(v.find((x) => x.scenario === "container gap")).toMatchObject({ gap: 8, unrepresented: [] })
  })
})

describe("Figma parity", () => {
  it("binds the three sets; lg and drawn positions stay platform-only (incomplete observation scope)", () => {
    const r = inputOtpFigmaReport(loadComponentInputs(root, "input-otp"))
    expect(r.coverage).toMatchObject({ variants: 34, observations: 40, comparisons: 216 })
    expect(r.value).toEqual({ approximation: 10, "match-by-value": 166, "not-represented": 40 })
    expect(r.anatomy.problems).toEqual([])
    expect(r.observationScope.sets.map((s: Obj) => [s.name, s.observedVariants, s.variants])).toEqual([["InputOTP", 6, 6], ["InputOTPGroup", 2, 4], ["InputOTPSlot", 3, 24]])
    expect(r.observationScope.coverage.complete).toBe(false)
  })

  it("drawn slot positions follow the composition relationships of the code's groups (corners and borders by side); radii differ (DSC-076)", async () => {
    const figma = (inputOtpFigmaReport(loadComponentInputs(root, "input-otp")) as Obj).representative.values as Obj[]
    const code = (inputOtpScenarios(await loadInputOtpCode(repo)).values as Obj[]).filter((x) => x.scenario === "slot position" && x.dir === "ltr" && (x.slots === 1 || x.slots === 3))
    const shape = (radii: (number | null)[], borders: (number | null)[]) => [radii.map((r) => (r ?? 0) > 0), borders.map((b) => (b ?? 0) > 0)]
    for (const f of figma) {
      const c = code.find((x) => x.position === f.position)!
      expect(shape(f.cornerRadii, f.borderWidths)).toEqual(shape(c.cornerRadii, c.borderWidths))
    }
    expect(figma.find((f) => f.position === "single")!.cornerRadii).toEqual([8, 8, 8, 8])
    expect(code.find((c) => c.position === "single")!.cornerRadii).toEqual([10, 10, 10, 10])
  })
})
