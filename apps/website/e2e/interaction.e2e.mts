// Runtime interaction of the overlay and menu components (OI-025, OI-026, OI-028 to OI-032,
// OI-035), on their documentation pages' basic examples, with a real keyboard and pointer: opening,
// the role and accessible name of what opens, focus moving in and back, keyboard navigation and
// dismissal. What a screen reader announces is not checked here.

import { expect, test, type Locator, type Page } from "@playwright/test"
import { openDocs, showExample } from "./docs-page.mts"

const example = async (page: Page, component: string) => {
  // After hydration: a key pressed before React attaches its handlers does nothing.
  await openDocs(page, `/docs/components/${component}`)
  return showExample(page, "basic")
}
const focused = (page: Page) => page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? "")
const isFocused = (l: Locator) => l.evaluate((el) => el === document.activeElement)
const focusInside = (l: Locator) => l.evaluate((el) => el.contains(document.activeElement))
// Base UI's focus guards (data-base-ui-focus-guard) sit at the trap's edges and send focus back in.
const trapped = (l: Locator) => l.evaluate((el) => el.contains(document.activeElement) || document.activeElement?.hasAttribute("data-base-ui-focus-guard") === true)

for (const component of ["dialog", "sheet"])
  test(`${component}: opens a named dialog with focus inside, traps Tab, closes on Escape and returns focus (OI-026)`, async ({ page }) => {
    const trigger = (await example(page, component)).getByRole("button").first()
    await trigger.click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAccessibleName(/.+/)
    await expect.poll(() => focusInside(dialog)).toBe(true)
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab")
      // The guard moves focus back in its own focus handler: wait for it to settle.
      await expect.poll(() => trapped(dialog), { timeout: 1000 }).toBe(true)
    }
    await expect.poll(() => focusInside(dialog), { timeout: 1000 }).toBe(true)
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect.poll(() => isFocused(trigger)).toBe(true)
  })

test("alert-dialog: opens a named alertdialog that an outside click does not dismiss; Escape closes it and returns focus (OI-026)", async ({ page }) => {
  const trigger = (await example(page, "alert-dialog")).getByRole("button").first()
  await trigger.click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAccessibleName(/.+/)
  await expect.poll(() => focusInside(dialog)).toBe(true)
  await page.mouse.click(5, 5)
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect.poll(() => isFocused(trigger)).toBe(true)
})

test("drawer: opens a named dialog with focus inside and closes on Escape, returning focus (OI-026)", async ({ page }) => {
  const trigger = (await example(page, "drawer")).getByRole("button").first()
  await trigger.click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAccessibleName(/.+/)
  await expect.poll(() => focusInside(dialog)).toBe(true)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect.poll(() => isFocused(trigger)).toBe(true)
})

test("popover: opens from the keyboard, closes on Escape and returns focus (OI-025)", async ({ page }) => {
  const trigger = (await example(page, "popover")).getByRole("button").first()
  // The page's preview opens popovers of its own: close them first, so only this one restores focus.
  const popups = page.locator("[data-slot=popover-content]").filter({ visible: true })
  await page.keyboard.press("Escape")
  await expect(popups).toHaveCount(0)
  const before = 0
  await trigger.focus()
  await page.keyboard.press("Enter")
  await expect(popups).toHaveCount(before + 1)
  // Escape also closes the preview's own: at most the earlier count remains.
  await page.keyboard.press("Escape")
  await expect.poll(() => popups.count()).toBeLessThanOrEqual(before)
  await expect.poll(() => isFocused(trigger)).toBe(true)
})

// The popup carries no tooltip role and the trigger no aria-describedby (Base UI 1.9.0): its text is
// not tied to the trigger for assistive technologies (recorded under OI-025).
test("tooltip: shows its text on keyboard focus and hides on Escape (OI-025)", async ({ page }) => {
  const trigger = (await example(page, "tooltip")).getByRole("button").first()
  // The page's previews open tooltips of their own (and close them as others open), so this one is
  // found by its text, which only this example uses, not by counting.
  const tip = page.locator("[data-slot=tooltip-content]").filter({ hasText: "Add to library" })
  await expect(tip).toBeHidden()
  await trigger.focus()
  await expect(tip).toBeVisible()
  expect([await tip.getAttribute("role"), await trigger.getAttribute("aria-describedby")]).toEqual([null, null])
  await page.keyboard.press("Escape")
  await expect(tip).toBeHidden()
})

test("hover-card: shows on hover and hides when the pointer leaves (OI-025)", async ({ page }) => {
  const trigger = (await example(page, "hover-card")).locator("[data-slot=hover-card-trigger]").first()
  // The page holds other hover cards (its own navigation): count against them.
  const cards = page.locator("[data-slot=hover-card-content]")
  const before = await cards.count()
  await trigger.hover()
  await expect(cards).toHaveCount(before + 1)
  await page.mouse.move(2, 2)
  await expect(cards).toHaveCount(before)
})

test("dropdown-menu: opens from the keyboard into a menu, moves with the arrows, closes on Escape and returns focus (OI-028)", async ({ page }) => {
  const trigger = (await example(page, "dropdown-menu")).getByRole("button").first()
  await trigger.focus()
  await page.keyboard.press("Enter")
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  const items = menu.getByRole("menuitem")
  expect(await items.count()).toBeGreaterThan(1)
  await page.keyboard.press("ArrowDown")
  const first = await focused(page)
  await page.keyboard.press("ArrowDown")
  expect(await focused(page)).not.toBe(first)
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
  await expect.poll(() => isFocused(trigger)).toBe(true)
})

test("context-menu: opens a menu at the pointer on right click and closes on Escape (OI-028)", async ({ page }) => {
  const area = (await example(page, "context-menu")).locator("[data-slot=context-menu-trigger]").first()
  await area.click({ button: "right" })
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  expect(await menu.getByRole("menuitem").count()).toBeGreaterThan(1)
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
})

test("menubar: a named menubar whose triggers open menus and move with the arrow keys (OI-029)", async ({ page }) => {
  const bar = (await example(page, "menubar")).getByRole("menubar")
  await expect(bar).toBeVisible()
  const triggers = bar.getByRole("menuitem")
  expect(await triggers.count()).toBeGreaterThan(1)
  await triggers.first().click()
  await expect(page.getByRole("menu")).toBeVisible()
  const before = await page.getByRole("menu").first().textContent()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("menu").first()).not.toHaveText(before ?? "")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("menu")).toHaveCount(0)
})

test("select: a combobox trigger opens a listbox from the keyboard, selects an option and shows it, and returns focus (OI-030)", async ({ page }) => {
  const trigger = (await example(page, "select")).getByRole("combobox").first()
  const before = await trigger.textContent()
  await trigger.focus()
  await page.keyboard.press("Enter")
  const list = page.getByRole("listbox")
  await expect(list).toBeVisible()
  const options = list.getByRole("option")
  expect(await options.count()).toBeGreaterThan(1)
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Enter")
  await expect(list).toBeHidden()
  await expect.poll(() => isFocused(trigger)).toBe(true)
  expect(await trigger.textContent()).not.toBe(before)
})

test("combobox: typing filters the options of a listbox; Escape closes it (OI-031)", async ({ page }) => {
  const input = (await example(page, "combobox")).getByRole("combobox").first()
  await input.click()
  const list = page.getByRole("listbox")
  await expect(list).toBeVisible()
  const all = await list.getByRole("option").count()
  expect(all).toBeGreaterThan(1)
  const first = (await list.getByRole("option").first().textContent())!.trim()
  await input.pressSequentially(first.slice(0, 3))
  await expect.poll(() => list.getByRole("option").count()).toBeLessThan(all)
  await page.keyboard.press("Escape")
  await expect(list).toBeHidden()
})

test("command: typing filters the items; the arrows move the active item (OI-032)", async ({ page }) => {
  const e = await example(page, "command")
  const input = e.getByRole("combobox").first()
  await input.click()
  const options = e.getByRole("option")
  const all = await options.count()
  expect(all).toBeGreaterThan(1)
  const selected = () => e.locator('[role=option][aria-selected="true"]').textContent()
  const a = await selected()
  await page.keyboard.press("ArrowDown")
  expect(await selected()).not.toBe(a)
  const text = (await options.first().textContent())!.trim()
  await input.pressSequentially(text.slice(0, 3))
  await expect.poll(() => options.count()).toBeLessThan(all)
})

test("navigation-menu: a trigger opens its content from the keyboard and Escape closes it, returning focus (OI-035)", async ({ page }) => {
  const nav = (await example(page, "navigation-menu")).getByRole("navigation").first()
  const trigger = nav.getByRole("button").first()
  await trigger.focus()
  await page.keyboard.press("Enter")
  await expect(trigger).toHaveAttribute("aria-expanded", "true")
  await page.keyboard.press("Escape")
  await expect(trigger).toHaveAttribute("aria-expanded", "false")
  await expect.poll(() => isFocused(trigger)).toBe(true)
})
