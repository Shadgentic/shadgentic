// Opening a documentation page for the browser tests: loaded and hydrated (React attached to its
// examples, so a key pressed or a value read is the client's), without waiting for an idle network,
// which a production page's link prefetching keeps busy for seconds.

import type { Page } from "@playwright/test"

export async function openDocs(page: Page, path: string) {
  await page.goto(path, { waitUntil: "load" })
  // The page heading, which every documentation page has (some list no examples).
  await page.waitForFunction(() => {
    const e = document.querySelector("h1")
    return !!e && Object.keys(e).some((k) => k.startsWith("__react"))
  })
}

/** Shows one example (its tab, on a hydrated page) and returns it: a page lists its examples as tabs. */
export async function showExample(page: Page, id: string) {
  const tab = page.locator(`[data-example-tab="example-${id}"]`)
  if ((await tab.count()) && (await tab.getAttribute("aria-selected")) !== "true") await tab.click()
  const e = page.locator(`#example-${id}`)
  await e.waitFor({ state: "visible" })
  await e.scrollIntoViewIfNeeded()
  return e
}
