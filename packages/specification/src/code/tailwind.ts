// Static implementation evidence for code: compiles class candidates with the installed
// Tailwind CSS compiler against the website's globals.css and parses the generated rules.
// This is static evidence; it is not browser-rendered conformance.

import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

export interface CssRule {
  /** Source order in the generated utilities layer (later wins at equal specificity). */
  order: number
  selector: string
  /** Enclosing at-rule preludes, outermost first (for example "media (hover: hover)"). */
  atRules: string[]
  declarations: [string, string][]
}

export interface CompiledCss {
  rules: CssRule[]
  /** Custom properties emitted for :root / :host by the theme layer. */
  theme: Map<string, string>
  /** Initial values of registered custom properties (@property). */
  initials: Map<string, string>
  /** Declarations of the base layer's universal rule (`* { … }`), which every element receives. */
  universal: Map<string, string>
}

/** Resolves CSS imports the way the website build does: package "style" entries or subpath exports. */
function cssResolver(site: string) {
  return (id: string): string => {
    const [first, ...rest] = id.split("/")
    const pkgName = first!.startsWith("@") ? `${first}/${rest.shift()}` : first!
    const dir = join(site, "node_modules", pkgName)
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
    if (!rest.length) {
      const style = pkg.exports?.["."]?.style ?? pkg.style
      if (!style) throw new Error(`No stylesheet entry for "${id}"`)
      return join(dir, style)
    }
    const sub = pkg.exports?.[`./${rest.join("/")}`]
    return join(dir, (typeof sub === "string" ? sub : sub?.style ?? sub?.default) ?? rest.join("/"))
  }
}

export async function compileClasses(site: string, globalsCss: string, candidates: string[]): Promise<CompiledCss> {
  const require = createRequire(join(site, "package.json"))
  const tailwind = (await import(require.resolve("tailwindcss").replace(/lib\.js$/, "lib.mjs"))) as {
    compile: (css: string, opts: object) => Promise<{ build: (candidates: string[]) => string }>
  }
  const resolve = cssResolver(site)
  const compiler = await tailwind.compile(globalsCss, {
    base: join(site, "src/app"),
    loadStylesheet: async (id: string, base: string) => {
      const path = id.startsWith(".") ? join(base, id) : resolve(id)
      return { path, base: dirname(path), content: readFileSync(path, "utf8") }
    },
  })
  return parseCompiled(compiler.build(candidates))
}

interface Block {
  prelude: string
  children: (Block | [string, string])[]
}

function parseBlocks(css: string): Block["children"] {
  let i = 0
  const parse = (): Block["children"] => {
    const out: Block["children"] = []
    let buffer = ""
    while (i < css.length) {
      const c = css[i++]!
      if (c === "/" && css[i] === "*") {
        i = css.indexOf("*/", i) + 2
      } else if (c === "{") {
        const prelude = buffer.trim()
        buffer = ""
        out.push({ prelude, children: parse() })
      } else if (c === "}") {
        if (buffer.trim()) pushDecl(out, buffer)
        return out
      } else if (c === ";") {
        pushDecl(out, buffer)
        buffer = ""
      } else buffer += c
    }
    return out
  }
  const pushDecl = (out: Block["children"], text: string) => {
    const t = text.trim()
    const colon = t.indexOf(":")
    if (colon > 0 && !t.startsWith("@")) out.push([t.slice(0, colon).trim(), t.slice(colon + 1).trim()])
  }
  return parse()
}

export function parseCompiled(css: string): CompiledCss {
  const rules: CssRule[] = []
  const theme = new Map<string, string>()
  const initials = new Map<string, string>()
  const universal = new Map<string, string>()
  let order = 0
  const walk = (nodes: Block["children"], selector: string | undefined, atRules: string[], layer: string | undefined) => {
    // Order is taken before nested blocks so a nested @supports override follows its fallback.
    const own = order++
    const decls: [string, string][] = []
    for (const n of nodes) {
      if (Array.isArray(n)) decls.push(n)
      else if (n.prelude.startsWith("@layer")) walk(n.children, selector, atRules, n.prelude.slice(6).trim())
      else if (n.prelude.startsWith("@property")) {
        const initial = n.children.find((c): c is [string, string] => Array.isArray(c) && c[0] === "initial-value")
        initials.set(n.prelude.slice(9).trim(), initial ? initial[1] : "")
      }
      else if (n.prelude.startsWith("@")) walk(n.children, selector, [...atRules, n.prelude.slice(1)], layer)
      else walk(n.children, n.prelude, atRules, layer)
    }
    if (!selector || !decls.length) return
    if (layer === "theme") for (const [k, v] of decls) if (k.startsWith("--")) theme.set(k, v)
    if (layer === "base" && selector === "*") for (const [k, v] of decls) universal.set(k, v)
    if (layer === "utilities") rules.push({ order: own, selector, atRules, declarations: decls })
  }
  walk(parseBlocks(css), undefined, [], undefined)
  return { rules, theme, initials, universal }
}
