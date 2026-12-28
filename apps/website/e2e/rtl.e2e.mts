// Right-to-left behaviour in the browser (OI-002, OI-046): what the static parity cannot place (the
// Switch thumb's translation, the Slider's value along the track) and Button's and Badge's icon-side
// padding (their parity is not part of the browser cases) in a right-to-left document.

import { expect, test } from "@playwright/test"
import { showExample } from "./docs-page.mts"

// Transitions off: switching the direction would otherwise animate paddings and transforms, read mid-way.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style")
      style.textContent = "*, ::before, ::after { transition-duration: 0s !important; transition-delay: 0s !important }"
      document.head.append(style)
    })
  })
})

test("switch: in a right-to-left document the checked thumb stays inside its track (OI-002, DSC-051, OI-063)", async ({ page }) => {
  await page.goto("/docs/components/switch", { waitUntil: "networkidle" })
  await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"))
  const root = (await showExample(page, "basic")).locator("[data-slot=switch]").first()
  await root.scrollIntoViewIfNeeded()
  await root.click()
  await expect(root).toHaveAttribute("data-checked", "")
  const thumb = root.locator("[data-slot=switch-thumb]")
  // After the transition (transform) settles.
  await expect.poll(async () => {
    const [r, t] = [(await root.boundingBox())!, (await thumb.boundingBox())!]
    return t.x >= r.x - 0.5 && t.x + t.width <= r.x + r.width + 0.5
  }).toBe(true)
})

test("direction: in a right-to-left provider the Slider's value runs from the right (OI-046)", async ({ page }) => {
  await page.goto("/docs/components/direction", { waitUntil: "networkidle" })
  const example = await showExample(page, "basic")
  const track = example.locator("[data-slot=slider-track]").first()
  const thumb = example.locator("[data-slot=slider-thumb]").first()
  const [r, t] = [(await track.boundingBox())!, (await thumb.boundingBox())!]
  // defaultValue 30: the thumb's centre sits 30 % of the track from its right edge.
  const fromRight = (r.x + r.width - (t.x + t.width / 2)) / r.width
  expect(fromRight).toBeGreaterThan(0.25)
  expect(fromRight).toBeLessThan(0.35)
  // The range input inside the thumb takes the keys.
  const input = thumb.locator("input").first()
  await input.focus()
  const value = async () => Number(await input.inputValue())
  const before = await value()
  await page.keyboard.press("ArrowLeft")
  // ArrowLeft moves towards the end of a right-to-left track: the value grows.
  expect(await value()).toBeGreaterThan(before)
})

for (const component of ["button", "badge"])
  test(`${component}: in a right-to-left document the icon side keeps the smaller padding, on the inline start (OI-002)`, async ({ page }) => {
    await page.goto(`/docs/components/${component}`, { waitUntil: "networkidle" })
    const icon = (await showExample(page, "with-icon")).locator(`[data-slot=${component}]:has(> [data-icon=inline-start])`).first()
    await icon.scrollIntoViewIfNeeded()
    const pads = () => icon.evaluate((el) => { const s = getComputedStyle(el); return { start: parseFloat(s.paddingInlineStart), end: parseFloat(s.paddingInlineEnd), left: parseFloat(s.paddingLeft), right: parseFloat(s.paddingRight) } })
    const ltr = await pads()
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"))
    const rtl = await pads()
    expect(ltr.start).toBeLessThan(ltr.end)
    // Logical: the same start and end, and the smaller physical side moves from the left to the right.
    expect([rtl.start, rtl.end]).toEqual([ltr.start, ltr.end])
    expect([rtl.right, rtl.left]).toEqual([ltr.left, ltr.right])
  })
