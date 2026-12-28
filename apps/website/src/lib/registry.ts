// The Shadgentic registry: every component as a shadcn registry item, so a project adds only the
// components its UIs use (`npx shadcn add @shadgentic/button`). Derived from the installed sources:
// each item's files, npm dependencies (at the website's versions) and registry dependencies come from
// its imports, so a new component or import needs no hand-written entry. scripts/registry.ts writes
// registry.json and runs `shadcn build`; the documentation's Installation section reads the same items.
// Component classes read the tokens through the stylesheet `shadgentic init` writes; the items carry
// no CSS of their own. One set of items per shadcn/ui style, served at /r/<style>/<name>.json (the
// CLI fills `{style}` in the registry URL from the project's components.json): base-nova from the
// website's components, radix-nova from the generated Radix components (packages/upstream/scripts/radix.ts).

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

export const NAMESPACE = "@shadgentic"

export interface RegistryItem {
  name: string
  type: "registry:ui" | "registry:lib" | "registry:hook"
  files: { path: string; type: RegistryItem["type"] }[]
  dependencies: string[]
  registryDependencies: string[]
}

// Website modules components import, each shipped as an item of its own.
const SHARED: Record<string, { name: string; type: RegistryItem["type"]; files: string[] }> = {
  "@/lib/cn": { name: "cn", type: "registry:lib", files: ["src/lib/cn.ts", "src/lib/theme-names.ts"] },
  "@/hooks/use-mobile": { name: "use-mobile", type: "registry:hook", files: ["src/hooks/use-mobile.ts"] },
}

const importsOf = (source: string) => [...source.matchAll(/^\s*(?:import|export)\b[^"']*?from\s*["']([^"']+)["']/gm)].map((m) => m[1]!)
/** The npm package of a bare specifier: @base-ui/react/menu → @base-ui/react. */
const packageOf = (specifier: string) => specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/")

export const STYLES = ["base-nova", "radix-nova"] as const
export type Style = (typeof STYLES)[number]
const UI: Record<Style, string> = { "base-nova": "src/components/ui", "radix-nova": "registry/radix-nova/ui" }
// Written by the Radix generator beside the components: the versions of the packages only they import.
const RADIX_GENERATED = "registry/radix-nova/generated.json"

export function registryItems(site: string, style: Style = "base-nova"): RegistryItem[] {
  const versions = (JSON.parse(readFileSync(join(site, "package.json"), "utf8")) as { dependencies: Record<string, string> }).dependencies
  // Radix components also need the packages only they import (radix-ui, vaul), at the recorded versions.
  if (style === "radix-nova") Object.assign(versions, (JSON.parse(readFileSync(join(site, RADIX_GENERATED), "utf8")) as { dependencies: Record<string, string> }).dependencies)
  const item = (name: string, type: RegistryItem["type"], files: string[]): RegistryItem => {
    const dependencies = new Set<string>()
    const registryDependencies = new Set<string>()
    for (const file of files) {
      for (const spec of importsOf(readFileSync(join(site, file), "utf8"))) {
        if (spec.startsWith("@/components/ui/")) registryDependencies.add(`${NAMESPACE}/${spec.slice("@/components/ui/".length)}`)
        else if (SHARED[spec]) registryDependencies.add(`${NAMESPACE}/${SHARED[spec].name}`)
        else if (spec.startsWith("@/")) throw new Error(`${file} imports ${spec}, which the registry does not ship`)
        else if (!spec.startsWith(".") && packageOf(spec) !== "react") {
          const version = versions[packageOf(spec)]
          if (!version) throw new Error(`${file} imports ${spec}, which has no recorded version`)
          dependencies.add(`${packageOf(spec)}@${version}`)
        }
      }
    }
    return { name, type, files: files.map((path) => ({ path, type })), dependencies: [...dependencies].sort(), registryDependencies: [...registryDependencies].sort() }
  }
  const ui = readdirSync(join(site, UI[style])).filter((f) => f.endsWith(".tsx")).sort()
  return [...Object.values(SHARED).map((s) => item(s.name, s.type, s.files)), ...ui.map((f) => item(f.replace(/\.tsx$/, ""), "registry:ui", [`${UI[style]}/${f}`]))]
}

/** registry.json for `shadcn build`. */
export const registryJson = (site: string, style: Style = "base-nova") => ({
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "shadgentic",
  homepage: "https://shadgentic.com",
  items: registryItems(site, style),
})
