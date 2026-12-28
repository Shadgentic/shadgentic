// A component's usage: the import of its parts (read from the component's exports) and the JSX of its
// first example. Read at prerender, like the examples themselves.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { examples } from "@/examples"

const read = (file: string) => {
  const path = join(/* turbopackIgnore: true */ process.cwd(), file)
  return existsSync(path) ? readFileSync(path, "utf8") : undefined
}

/** The component's parts: the capitalised names it exports (not its variants helpers or types). */
export function partsOf(source: string): string[] {
  const names = [...source.matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => m[1]!.split(",").map((s) => s.trim()))
  return names.filter((n) => /^[A-Z]\w*$/.test(n))
}

/** The JSX an example returns, dedented: `return (…)` or a one-line `return <…>`. */
export function jsxOf(source: string): string | undefined {
  const block = source.match(/\n(\s*)return \(\n([\s\S]*?)\n\1\)\n/)
  if (block) {
    const lines = block[2]!.split("\n")
    const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length))
    return lines.map((l) => l.slice(indent)).join("\n")
  }
  return source.match(/\n\s*return (<.*>)\n/)?.[1]
}

export function usageOf(slug: string, exampleId: string | undefined): { imports: string; code?: string } | undefined {
  const source = read(`src/components/ui/${slug}.tsx`)
  const parts = source ? partsOf(source) : []
  if (!parts.length) return undefined
  const example = exampleId ? examples[slug]?.[exampleId] : undefined
  const code = example ? read(example.file) : undefined
  return { imports: `import { ${parts.join(", ")} } from "@/components/ui/${slug}"`, code: code ? jsxOf(code) : undefined }
}
