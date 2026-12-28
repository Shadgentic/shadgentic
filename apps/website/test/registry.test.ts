// The Shadgentic registry: one item per installed component, derived from its imports, so adding a
// component or an import needs no hand-written entry and nothing it needs is left out.

import { readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { documented } from "../src/content/components"
import { NAMESPACE, registryItems, STYLES } from "../src/lib/registry"

const site = fileURLToPath(new URL("..", import.meta.url))
const items = registryItems(site)
const names = new Set(items.map((i) => `${NAMESPACE}/${i.name}`))

describe("registry", () => {
  it("has an item for every installed and every documented component", () => {
    const ui = readdirSync(join(site, "src/components/ui")).map((f) => f.replace(/\.tsx$/, ""))
    expect(ui.filter((n) => !names.has(`${NAMESPACE}/${n}`))).toEqual([])
    expect(Object.keys(documented).filter((n) => !names.has(`${NAMESPACE}/${n}`))).toEqual([])
  })

  it("resolves every registry dependency to an item, and pins packages to the website's versions", () => {
    expect(items.flatMap((i) => i.registryDependencies).filter((d) => !names.has(d))).toEqual([])
    const button = items.find((i) => i.name === "button")!
    expect(button.registryDependencies).toEqual([`${NAMESPACE}/cn`])
    expect(button.dependencies).toEqual(expect.arrayContaining([expect.stringMatching(/^@base-ui\/react@/)]))
  })

  it("serves Shadgentic's Radix components for radix-nova projects, with radix-ui and their own dependencies", () => {
    const radix = registryItems(site, "radix-nova")
    const names = new Set(radix.map((i) => `${NAMESPACE}/${i.name}`))
    expect(STYLES).toEqual(["base-nova", "radix-nova"])
    expect(radix.flatMap((i) => i.registryDependencies).filter((d) => !names.has(d))).toEqual([])
    const button = radix.find((i) => i.name === "button")!
    expect(button.files[0]!.path).toBe("registry/radix-nova/ui/button.tsx")
    expect(button.dependencies).toEqual(expect.arrayContaining([expect.stringMatching(/^radix-ui@\^/)]))
  })
})
