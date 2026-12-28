// Gamut (OI-001): how Chromium shows the stylesheet's colors that lie outside sRGB. The specification
// keeps upstream's OKLCH and the Figma binding stores channel-clipped sRGB (srgb-clip); CSS Color 4
// also defines gamut mapping (chroma reduction). Each out-of-gamut color is drawn into an sRGB canvas
// and its pixel compared, at 8 bits, with both.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { clampToSrgb, convert, customProperties, gamutMapToSrgb, inSrgbGamut, parseCssValue, type Color } from "../../../packages/tokens/src/index.ts"

const here = fileURLToPath(new URL(".", import.meta.url))
const css = readFileSync(join(here, "../src/app/globals.css"), "utf8")
// Every base color and theme the specification defines (the stylesheet holds the canonical ones only).
const contracts = ["theme.json", "base-color.json", "primitives.json"].map((f) => JSON.parse(readFileSync(join(here, "../../../packages/specification/contracts/tokens", f), "utf8")) as unknown)
const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255)

test("Chromium draws out-of-sRGB colors channel-clipped, as the Figma binding stores them (OI-001)", async ({ page }) => {
  const colors = new Map<string, Color>()
  for (const selector of [":root", ".dark"])
    for (const [, raw] of customProperties(css, selector)) {
      const v = parseCssValue(raw.trim())
      if (v.ok && v.value.type === "color" && v.value.color.alpha === 1 && !inSrgbGamut(v.value.color, 1e-6)) colors.set(raw.trim(), v.value.color)
    }
  // Token values are color objects ({ space, components, alpha }), written here as CSS oklch().
  const walk = (o: unknown): void => {
    if (!o || typeof o !== "object") return
    // A color object when these fields are present, checked next.
    const c = o as Color
    if (c.space && Array.isArray(c.components) && c.alpha === 1) {
      if (!inSrgbGamut(c, 1e-6)) {
        const [l, ch, h] = convert(c, "oklch").components
        const text = `oklch(${l} ${ch} ${Number.isNaN(h) ? 0 : h})`
        colors.set(text, c)
      }
      return
    }
    for (const v of Object.values(o)) walk(v)
  }
  contracts.forEach(walk)
  const list = [...colors.keys()]
  expect(list.length).toBeGreaterThan(0)
  await page.setContent("<canvas width=1 height=1></canvas>")
  const drawn = await page.evaluate((list) => {
    const ctx = document.querySelector("canvas")!.getContext("2d", { colorSpace: "srgb", willReadFrequently: true })!
    return list.map((c) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1, { colorSpace: "srgb" }).data.slice(0, 3)]
    })
  }, list)
  const verdicts = list.map((c, i) => {
    const color = colors.get(c)!
    const clip = convert(clampToSrgb(color).color, "srgb").components.map(byte)
    const mapped = convert(gamutMapToSrgb(color).color, "srgb").components.map(byte)
    const near = (a: number[]) => a.every((v, j) => Math.abs(v - drawn[i]![j]!) <= 1)
    return { c, drawn: drawn[i], clip, mapped, matches: near(clip) ? "clip" : near(mapped) ? "map" : "neither" }
  })
  const differ = verdicts.filter((v) => v.clip.join() !== v.mapped.join()).length
  console.log(`clip and gamut mapping differ for ${differ} of them`)
  expect(differ).toBeGreaterThan(0)
  console.log(`${list.length} out-of-gamut colors: ${JSON.stringify(verdicts.reduce((a, v) => ({ ...a, [v.matches]: (a[v.matches] ?? 0) + 1 }), {} as Record<string, number>))}`)
  expect(verdicts.filter((v) => v.matches !== "clip")).toEqual([])
})
