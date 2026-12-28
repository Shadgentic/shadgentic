// Browser check of the static code parity (OI-014). The static evaluator reads the compiled
// stylesheet without a browser, under assumptions (inheritance, the cascade, selectors, logical
// properties). Here every element tree it evaluated at rest is rendered in Chromium with the
// website's real stylesheet, and each value it read is compared with the browser's computed value,
// with the parity tolerances. Differences are reported against e2e/parity.known.json, each with
// its cause: a new one fails, and so does a recorded one that no longer occurs.

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { compareValues, parseCssValue, type Color, type ResolvedValue } from "../../../packages/tokens/src/index.ts"

type CssVal = { kind: "color"; color: never } | { kind: "length"; px: number } | { kind: "number"; n: number } | { kind: "percent"; p: number } | { kind: "keyword"; k: string }
interface Case {
  component: string
  dark: boolean
  dir: "ltr" | "rtl"
  hover: boolean
  pressed: boolean
  focusVisible: boolean
  composition: boolean
  media: string[]
  html: string
  expect: { el: number; part: string; property: string; value: CssVal }[]
}

const here = fileURLToPath(new URL(".", import.meta.url))

/** The computed property the browser reports for each canonical property (a ring is read from box-shadow below; translate is drawn through another property: not compared here). */
export const CSS: Record<string, string> = {
  "background-color": "background-color",
  "foreground-color": "color",
  "border-color": "border-top-color",
  "border-width": "border-top-width",
  "border-block-start-width": "border-block-start-width",
  "border-block-end-width": "border-block-end-width",
  radius: "border-start-start-radius",
  "radius-top-left": "border-top-left-radius",
  "radius-top-right": "border-top-right-radius",
  "radius-bottom-left": "border-bottom-left-radius",
  "radius-bottom-right": "border-bottom-right-radius",
  "border-top-width": "border-top-width",
  "border-right-width": "border-right-width",
  "border-bottom-width": "border-bottom-width",
  "border-left-width": "border-left-width",
  height: "height",
  "min-height": "min-height",
  width: "width",
  "icon-size": "width",
  "padding-inline-start": "padding-inline-start",
  "padding-inline-end": "padding-inline-end",
  "padding-block": "padding-block-start",
  "padding-block-start": "padding-block-start",
  "padding-block-end": "padding-block-end",
  gap: "column-gap",
  "font-size": "font-size",
  "line-height": "line-height",
  "font-weight": "font-weight",
  opacity: "opacity",
  "pointer-events": "pointer-events",
  "text-decoration": "text-decoration-line",
  "animation-name": "animation-name",
}

const mul = (m: number[][], v: number[]) => m.map((r) => r[0]! * v[0]! + r[1]! * v[1]! + r[2]! * v[2]!)
const D50 = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585]
const BRADFORD_D50_D65 = [
  [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
  [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
  [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
]
const XYZ_D65_TO_LINEAR_SRGB = [
  [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
  [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
  [0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
]
const encode = (v: number) => (Math.abs(v) <= 0.0031308 ? 12.92 * v : Math.sign(v) * (1.055 * Math.abs(v) ** (1 / 2.4) - 0.055))
const alphaOf = (a: string | undefined) => (a === undefined ? 1 : a.endsWith("%") ? Number(a.slice(0, -1)) / 100 : Number(a))

/** A color as Chromium serializes a computed value (CSS Color 4): rgb[a](), lab(), oklab(), oklch() or color(srgb …); lab() goes to sRGB through XYZ D50 and Bradford. */
export function browserColor(raw: string): Color | undefined {
  const m = /^(rgba?|lab|oklab|oklch|color)\((.*)\)$/.exec(raw.trim())
  if (!m) return undefined
  const [body, alpha] = m[2]!.includes("/") ? m[2]!.split("/").map((x) => x.trim()) : m[1]!.startsWith("rgb") && m[2]!.split(",").length === 4 ? [m[2]!.split(",").slice(0, 3).join(" "), m[2]!.split(",")[3]!.trim()] : [m[2]!, undefined]
  const parts = body!.replace(/,/g, " ").trim().split(/\s+/)
  const n = (x: string) => (x === "none" ? 0 : Number(x))
  const a = alphaOf(alpha)
  if (m[1] === "rgb" || m[1] === "rgba") return { space: "srgb", components: parts.map((x) => n(x) / 255) as [number, number, number], alpha: a }
  if (m[1] === "oklab") return { space: "oklab", components: parts.map(n) as [number, number, number], alpha: a }
  if (m[1] === "oklch") return { space: "oklch", components: parts.map(n) as [number, number, number], alpha: a }
  if (m[1] === "color") return parts[0] === "srgb" ? { space: "srgb", components: parts.slice(1).map(n) as [number, number, number], alpha: a } : undefined
  const [L, A, B] = parts.map(n) as [number, number, number]
  const k = 24389 / 27
  const e = 216 / 24389
  const fy = (L + 16) / 116
  const fx = A / 500 + fy
  const fz = fy - B / 200
  const xyz50 = [fx ** 3 > e ? fx ** 3 : (116 * fx - 16) / k, L > k * e ? fy ** 3 : L / k, fz ** 3 > e ? fz ** 3 : (116 * fz - 16) / k].map((v, i) => v * D50[i]!)
  const lin = mul(XYZ_D65_TO_LINEAR_SRGB, mul(BRADFORD_D50_D65, xyz50))
  return { space: "srgb", components: lin.map(encode) as [number, number, number], alpha: a }
}

/** A window width at which exactly the assumed `width >= …rem` queries match (16 px root): just above the widest, or 360 px for none. */
export function widthFor(media: readonly string[]): number {
  const rem = media.map((m) => Number(/width >= ([\d.]+)rem/.exec(m)?.[1])).filter((n) => !Number.isNaN(n))
  if (rem.length !== media.length) throw new Error(`unsupported media assumption: ${media.join(", ")}`)
  return rem.length ? Math.max(...rem) * 16 + 8 : 360
}

/** The static value as the parity compares it; a percentage, or a keyword the browser computes to a length, is not compared. */
function expected(v: CssVal, property: string, fontSizePx: number): ResolvedValue | { keyword: string } | undefined {
  if (v.kind === "color") return { type: "color", color: v.color }
  if (v.kind === "length") return { type: "dimension", dimension: { value: v.px, unit: "px" } }
  // The parity counts these as inheritance, not as values.
  if (v.kind === "keyword" && (v.k === "inherit" || v.k === "currentcolor")) return undefined
  if (v.kind === "keyword") return ["height", "width", "min-height", "icon-size", "line-height"].includes(property) ? undefined : { keyword: v.k }
  if (v.kind === "percent") return property === "opacity" ? { type: "number", number: v.p / 100 } : undefined
  // A unitless 0 (rounded-none) is a length of 0.
  if (v.n === 0 && (property === "radius" || property.startsWith("radius-"))) return { type: "dimension", dimension: { value: 0, unit: "px" } }
  if (property === "font-weight") return { type: "fontWeight", fontWeight: v.n }
  if (property === "line-height") return { type: "dimension", dimension: { value: v.n * fontSizePx, unit: "px" } }
  return { type: "number", number: v.n }
}

export interface Difference {
  example?: string
  component: string
  part: string
  property: string
  mode: string
  expected: string
  actual: string
}

const interactive = (c: { hover: boolean; pressed: boolean; focusVisible: boolean; html: string }) => c.hover || c.pressed || c.focusVisible || c.html.includes("data-sg-focused")

// Two halves, run in parallel by Playwright's workers: the cases at rest and those in a state.
for (const half of ["at rest", "in interaction states"] as const)
test(`the static evaluator's values equal the browser's ${half}, for every component tree`, async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), "sg-browser-"))
  // Collected once by the global setup (e2e/global-setup.mts).
  const cases = readFileSync(process.env.SG_BROWSER_CASES!, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Case).filter((c) => interactive(c) === (half !== "at rest"))

  // The website's stylesheets on a blank page: no React re-rendering under the cases.
  await page.goto("/")
  const sheets = await page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href))
  expect(sheets.length).toBeGreaterThan(0)
  // Transitions off: a forced state is read at its end value, not partway (the static evaluator reads
  // declared values; animations are left as they are, their names are compared).
  const still = "<style>*, ::before, ::after { transition-duration: 0s !important; transition-delay: 0s !important }</style>"
  // The pointer rests on a topmost element of its own in the corner, so no real :hover reaches a case
  // (fixed parts such as Sidebar's reach the corner too); only forced states apply.
  const pointer = '<div id="sg-pointer" style="position: fixed; top: 0; left: 0; width: 8px; height: 8px; z-index: 2147483647"></div>'
  await page.setContent(`<!doctype html><html><head>${sheets.map((h) => `<link rel="stylesheet" href="${h}">`).join("")}${still}</head><body>${pointer}<div id="sg-root"></div></body></html>`, { waitUntil: "load" })
  await page.mouse.move(2, 2)
  // Interaction states as the static evaluator reads them: hover and active on every element of the
  // case. In a composed tree, focus (and focus-within on its ancestors) on the element the tree marks
  // focused, whatever the focus flag (a menu's highlighted item holds focus); otherwise :focus-visible
  // document-wide with the flag, as hover is.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("DOM.enable")
  await cdp.send("CSS.enable")
  const force = async (c: Case) => {
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 })
    const query = (selector: string) => cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector }).then((r) => r.nodeIds)
    const [all, marked, ancestors] = await Promise.all([query("#sg-root *"), c.composition ? query("#sg-root [data-sg-focused]") : [], c.composition ? query("#sg-root *:has([data-sg-focused])") : []])
    const focused = new Set(marked)
    const within = new Set(ancestors)
    const flagged = !c.composition && c.focusVisible
    // Sent together: the protocol applies them in order, without a round trip each.
    await Promise.all(
      all.flatMap((nodeId) => {
        const forced = [...(c.hover ? ["hover"] : []), ...(c.pressed ? ["active"] : []), ...(flagged ? ["focus-visible"] : []), ...(focused.has(nodeId) ? ["focus", "focus-visible", "focus-within"] : []), ...(within.has(nodeId) ? ["focus-within"] : [])]
        return forced.length ? [cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: forced })] : []
      }),
    )
  }
  const differences = new Map<string, Difference & { count: number }>()
  let compared = 0
  let skipped = 0
  const skippedBy = new Map<string, number>()
  const skip = (why: string) => {
    skipped++
    skippedBy.set(why, (skippedBy.get(why) ?? 0) + 1)
  }
  // Grouped by window width (the viewport each static evaluation assumed).
  const ordered = [...cases].sort((a, b) => widthFor(a.media) - widthFor(b.media))
  for (let i = 0; i < ordered.length; i += 200) {
    const width = widthFor(ordered[i]!.media)
    const batch = ordered.slice(i, i + 200).filter((c) => widthFor(c.media) === width)
    i -= 200 - batch.length
    await page.setViewportSize({ width, height: 900 })
    // Cases at rest are rendered and read in one call; a case in an interaction state is rendered,
    // its pseudo-classes forced through the DevTools protocol, then read.
    const evaluate = (cases: Case[], step: "both" | "render" | "read") =>
      page.evaluate(
      ({ batch, css, step }) =>
        batch.map((c) => {
          const root = document.getElementById("sg-root")!
          if (step !== "read") {
            const html = document.documentElement
            html.classList.toggle("dark", c.dark)
            html.setAttribute("dir", c.dir)
            root.innerHTML = c.html
          }
          if (step === "render") return []
          return c.expect.map((e) => {
            const el = root.querySelector(`[data-sg-el="${e.el}"]`)
            if (!el) return undefined
            const s = getComputedStyle(el)
            // padding-block is one value only when both block sides are equal.
            if (e.property === "padding-block" && s.paddingBlockStart !== s.paddingBlockEnd) return { value: undefined, fontSize: 0, sides: true }
            // A border's color and width are one value only when all four sides are equal.
            // A border color with no border drawn (every side 0 wide) is not compared.
            if (e.property === "border-color" && [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].every((w) => parseFloat(w) === 0)) return { value: undefined, fontSize: 0, sides: true }
            if (e.property === "border-color" && new Set([s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor]).size > 1) return { value: undefined, fontSize: 0, sides: true }
            if (e.property === "border-width" && new Set([s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth]).size > 1) return { value: undefined, fontSize: 0, sides: true }
            // radius is one value only when all four corners are equal.
            if (e.property === "radius" && new Set([s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]).size > 1) return { value: undefined, fontSize: 0, sides: true }
            // A ring is box-shadow's fourth layer (Tailwind: inset shadow, inset ring, ring offset, ring,
            // shadow, which may be several layers): its color, then three 0 lengths and its spread, the ring's
            // width. No box-shadow: no ring.
            if (e.property === "ring-width" || e.property === "ring-color") {
              if (s.boxShadow === "none") return { value: e.property === "ring-width" ? "0px" : undefined, fontSize: 0 }
              const layers = s.boxShadow.split(/,(?![^(]*\))/)
              const ring = layers.length >= 5 ? /^(.+) 0px 0px 0px (-?[\d.]+px)$/.exec(layers[3]!.trim()) : null
              return { value: ring ? (e.property === "ring-width" ? ring[2] : ring[1]) : undefined, fontSize: 0 }
            }
            return { value: css[e.property] ? s.getPropertyValue(css[e.property]!) : undefined, fontSize: parseFloat(s.fontSize) }
          })
        }),
      { batch: cases, css: CSS, step },
    )
    const read: Awaited<ReturnType<typeof evaluate>> = []
    const stateless = (c: Case) => !c.hover && !c.pressed && !c.focusVisible && !c.html.includes("data-sg-focused")
    const atRest = batch.filter(stateless)
    const restRead = atRest.length ? await evaluate(atRest, "both") : []
    for (const c of batch) {
      if (stateless(c)) {
        read.push(restRead.shift()!)
        continue
      }
      await evaluate([c], "render")
      await force(c)
      read.push((await evaluate([c], "read"))[0]!)
    }
    batch.forEach((c, ci) => {
      c.expect.forEach((e, ei) => {
        const got = read[ci]![ei]
        const want = got ? expected(e.value, e.property, got.fontSize) : undefined
        if (!got) return skip(`${e.property}: element not found`)
        if ("sides" in got) return skip(`${e.property}: sides or corners differ, or no border is drawn`)
        if (got.value === undefined) return skip(`${e.property}: not read in the browser`)
        if (!want) return skip(`${e.property}: static ${e.value.kind}`)
        let same: boolean
        if ("keyword" in want) same = got.value.trim() === want.keyword
        else {
          const color = want.type === "color" ? browserColor(got.value) : undefined
          const parsed = color ? { ok: true as const, value: { type: "color" as const, color } } : parseCssValue(got.value.trim())
          const actual = parsed.ok && want.type === "fontWeight" && parsed.value.type === "number" ? parsed.value : parsed.ok ? parsed.value : undefined
          if (!actual) return skip(`${e.property}: browser value not parsed (${got.value.trim().replace(/[\d.]+/g, "n").slice(0, 40)})`)
          const r = compareValues(want, actual)
          if (r.status === "incomparable") return skip(`${e.property}: ${r.reason}`)
          same = r.status === "match"
        }
        compared++
        if (same) return
        const mode = `${c.dark ? "dark" : "light"} ${c.dir}${c.hover ? " hover" : ""}${c.pressed ? " pressed" : ""}${c.focusVisible ? " focus" : ""}`
        const key = `${c.component} ${e.part} ${e.property} ${mode}`
        const d = differences.get(key)
        if (d) d.count++
        else differences.set(key, { component: c.component, part: e.part, property: e.property, mode, expected: JSON.stringify(want), actual: got.value.trim(), count: 1, example: c.html })
      })
    })
  }
  const found = [...differences.values()].sort((a, b) => (`${a.component} ${a.part} ${a.property} ${a.mode}` < `${b.component} ${b.part} ${b.property} ${b.mode}` ? -1 : 1))
  writeFileSync(join(dir, "differences.json"), JSON.stringify(found, null, 2))
  writeFileSync(join(dir, "skipped.json"), JSON.stringify(Object.fromEntries([...skippedBy].sort((a, b) => b[1] - a[1])), null, 2))
  console.log(`${cases.length} cases, ${compared} values compared, ${skipped} not comparable, ${found.length} kinds of difference (${join(dir, "differences.json")})`)
  const known = JSON.parse(readFileSync(join(here, "parity.known.json"), "utf8")) as { causes: Record<string, string>; differences: Record<string, string> }
  for (const cause of Object.values(known.differences)) expect(known.causes[cause], cause).toBeDefined()
  // This half's recorded differences: those whose mode names a state, or none.
  const recorded = Object.keys(known.differences).filter((k) => / (hover|pressed|focus)$/.test(k) === (half !== "at rest"))
  expect(found.map((d) => `${d.component} ${d.part} ${d.property} ${d.mode}`)).toEqual(recorded)
})
