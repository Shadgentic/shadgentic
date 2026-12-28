// Runtime behaviour of the components whose behaviour a static reading cannot show (OI-017, OI-019,
// OI-041, OI-044), on their documentation pages' examples, with a real keyboard and pointer.

import { expect, test, type Page } from "@playwright/test"
import { showExample } from "./docs-page.mts"

const example = async (page: Page, component: string, id: string) => {
  await page.goto(`/docs/components/${component}`, { waitUntil: "networkidle" })
  return showExample(page, id)
}
const activeText = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "")

test("calendar: arrows move focus between days, Page Down changes the month, Enter selects (OI-017)", async ({ page }) => {
  // OI-062: the base-nova day button now receives the ref the day picker focuses.
  const e = await example(page, "calendar", "single")
  const grid = e.getByRole("grid").first()
  const month = await grid.getAttribute("aria-label")
  // A click starts the day picker's own focus tracking (a scripted focus() does not).
  const day = grid.locator("button[data-day]").nth(10)
  await day.click()
  const start = await activeText(page)
  await page.keyboard.press("ArrowRight")
  await expect.poll(() => activeText(page)).not.toBe(start)
  const moved = await activeText(page)
  await page.keyboard.press("Enter")
  await expect(e.locator("[data-selected=true] button[data-day], button[data-day][aria-selected=true]").first()).toHaveText(moved)
  await page.keyboard.press("PageDown")
  await expect(e.getByRole("grid").first()).not.toHaveAttribute("aria-label", month!)
})

test("resizable: the handle is a separator the arrow keys move (OI-019)", async ({ page }) => {
  const e = await example(page, "resizable", "horizontal")
  const handle = e.getByRole("separator").first()
  await handle.focus()
  const before = await handle.getAttribute("aria-valuenow")
  expect(before).not.toBeNull()
  await page.keyboard.press("ArrowRight")
  await expect.poll(() => handle.getAttribute("aria-valuenow")).not.toBe(before)
})

test("carousel: Next and Previous move the slides, Previous disabled at the start (OI-019)", async ({ page }) => {
  const e = await example(page, "carousel", "basic")
  const region = e.locator("[data-slot=carousel]").first()
  await expect(region).toHaveAttribute("aria-roledescription", "carousel")
  const previous = e.locator("[data-slot=carousel-previous]").first()
  const next = e.locator("[data-slot=carousel-next]").first()
  await expect(previous).toBeDisabled()
  await next.click()
  await expect(previous).toBeEnabled()
  await previous.click()
  await expect(previous).toBeDisabled()
})

test("sidebar: Cmd or Ctrl with B collapses and expands it, and the state is kept in a cookie (OI-044)", async ({ page, context }) => {
  const e = await example(page, "sidebar", "demo")
  const sidebar = e.locator("[data-slot=sidebar]").first()
  const state = () => sidebar.getAttribute("data-state")
  const before = await state()
  // A click inside the example (its panel also holds the description and the code).
  await e.locator("[data-example-preview]").click({ position: { x: 5, y: 5 } })
  await page.keyboard.press(process.platform === "darwin" ? "Meta+b" : "Control+b")
  await expect.poll(state).not.toBe(before)
  const cookie = (await context.cookies()).find((c) => c.name === "sidebar_state")
  expect(cookie?.value).toBe(before === "expanded" ? "false" : "true")
  await page.keyboard.press(process.platform === "darwin" ? "Meta+b" : "Control+b")
  await expect.poll(state).toBe(before)
})

test("message-scroller: a log region whose scroll buttons are named (OI-041)", async ({ page }) => {
  const e = await example(page, "message-scroller", "group-chat")
  await expect(e.getByRole("log").first()).toBeVisible()
  for (const b of await e.locator("[data-slot^=message-scroller-scroll]").all()) await expect(b).toHaveAccessibleName(/.+/)
})
