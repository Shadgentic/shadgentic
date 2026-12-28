// Automated accessibility checks (axe-core, WCAG 2.1 A and AA) of every component's usage examples,
// on its documentation page, in light and dark mode. Violations are compared per component with
// e2e/a11y.known.json, each with its cause: a new one fails, and so does a recorded one that is gone.
// What axe cannot decide (announcements, reading order, meaningful names) stays a manual check.

import { appendFileSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { openDocs, showExample } from "./docs-page.mts"

const here = fileURLToPath(new URL(".", import.meta.url))
const components = readdirSync(join(here, "../src/app/docs/components"), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort()
const known = JSON.parse(readFileSync(join(here, "a11y.known.json"), "utf8")) as { causes: Record<string, string>; violations: Record<string, string> }

for (const component of components)
  test(`${component}: its examples have no WCAG 2.1 A or AA violation axe finds, beyond the recorded ones`, async ({ page }) => {
    // Questionnaire loops under React's development Strict Mode (OI-061): checked on CI's production build.
    test.skip(!process.env.CI && component === "questionnaire", "OI-061: development mode only")
    const found: string[] = []
    // Each mode from a fresh load in that system color scheme (the site follows it): switching the
    // class on a live page would measure colors mid-transition.
    for (const mode of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: mode })
      await openDocs(page, `/docs/components/${component}`)
      // A page that renders no example (none in its contract, or a crash) is recorded, not skipped.
      if ((await page.locator("[data-example-preview]").count()) === 0) {
        found.push(`${component} no-examples ${mode}`)
        continue
      }
      // Each example in its tab (only the chosen one is shown); the rendered examples only, not the
      // page's own titles, descriptions and code.
      const tabs = await page.locator("[data-example-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-example-tab")!.replace(/^example-/, "")))
      for (const id of tabs.length ? tabs : [undefined]) {
        if (id) await showExample(page, id)
        const r = await new AxeBuilder({ page }).include("[data-example-preview]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()
        for (const v of r.violations) if (!found.includes(`${component} ${v.id} ${mode}`)) found.push(`${component} ${v.id} ${mode}`)
        if (process.env.SG_A11Y_DUMP) appendFileSync(process.env.SG_A11Y_DUMP, r.violations.map((v) => JSON.stringify({ component, mode, example: id, id: v.id, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(" "), summary: n.failureSummary?.replace(/\s+/g, " ").slice(0, 300), html: n.html.slice(0, 200) })) })).join("\n") + (r.violations.length ? "\n" : ""))
      }
    }
    const recorded = Object.keys(known.violations).filter((k) => k.startsWith(`${component} `))
    for (const k of recorded) expect(known.causes[known.violations[k]!], k).toBeDefined()
    expect(found.sort()).toEqual(recorded.sort())
  })
