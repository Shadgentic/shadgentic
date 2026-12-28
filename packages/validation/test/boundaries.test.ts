import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// ADR 0001 §8: contracts and validation never depend on website, framework, browser or Figma code.
const FORBIDDEN = /from\s+["'](next|next\/.*|react|react-dom|@figma\/.*|@shadgentic\/website|.*apps\/website.*)["']/
const CORE_DIRS = ["../src/", "../../contracts/src/", "../../tokens/src/"].map((p) => fileURLToPath(new URL(p, import.meta.url)))
// The CLI is the only file-system adapter; the core stays portable.
const NODE_ONLY = /from\s+["']node:/

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? (n === "cli" || n === "generated" ? [] : files(p)) : p.endsWith(".ts") ? [p] : []
  })
}

/** Removes comments and string literals so prose mentioning "document." or "figma.com" is ignored. */
function code(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""')
}

describe("package boundaries", () => {
  it("detects real violations and ignores prose", () => {
    expect(code("const w = window.innerWidth")).toMatch(/(?<![.\w])(window|document|figma)\.\w/)
    expect(code("const t = p.figma.type")).not.toMatch(/(?<![.\w])(window|document|figma)\.\w/)
    expect(code('const s = "the whole document." // figma.com')).not.toMatch(/(?<![.\w])(window|document|figma)\.\w/)
    expect('import x from "next/link"').toMatch(FORBIDDEN)
  })

  for (const file of CORE_DIRS.flatMap(files)) {
    it(`${file.split("/packages/")[1]} imports no website, framework, Figma or Node APIs`, () => {
      const src = readFileSync(file, "utf8")
      expect(src).not.toMatch(FORBIDDEN)
      expect(src).not.toMatch(NODE_ONLY)
      expect(code(src)).not.toMatch(/(?<![.\w])(window|document|figma)\.\w/)
    })
  }
})
