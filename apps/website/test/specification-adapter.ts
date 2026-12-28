// Technical debt (Step 6d-3 review): the markup tests compare the real engines' server markup with
// the composed trees of the specification adapters, which the website does not depend on. The
// adapter module is imported at run time from a computed path, so the website program does not
// type-check specification sources. This is not a package integration pattern; replace it if the
// specification gains a public entry for its adapters. A missing adapter fails explicitly.

import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"

export async function specificationAdapter<T>(name: string): Promise<T> {
  const url = new URL(`../../../packages/specification/src/components/${name}.ts`, import.meta.url)
  if (!existsSync(fileURLToPath(url))) throw new Error(`Specification adapter not found: ${fileURLToPath(url)}`)
  return (await import(/* @vite-ignore */ url.href)) as T
}
