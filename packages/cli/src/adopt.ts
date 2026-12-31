// `shadgentic adopt`: moves an existing shadcn/ui project onto Shadgentic's components without
// losing what the team changed. For each component in the project: the shadcn/ui file it started
// from (base), the team's file (yours) and the Shadgentic file (ours) are merged three ways. A
// component nobody changed is replaced; changes that don't touch what Shadgentic changed are kept;
// where both changed the same lines and the team only swapped a value class (h-9 to h-11) that
// Shadgentic turned into a token class (h-button-height-default), Shadgentic's line is kept and the
// value becomes a token proposal (point the button height at spacing 11), so the look survives in
// Figma too. Anything else stays as a conflict marked in the file, never overwritten. The project's
// style (components.json) picks the files: base-nova, or radix-nova, Shadgentic's Radix components, so
// a Radix project keeps Radix and its call sites.

import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { readConfig, readSpecification, themeLines, UTILITY } from "@shadgentic/sync"

type Obj = Record<string, any>

export interface AdoptData {
  /** Per shadcn/ui style (base-nova, radix-nova), each component's upstream file and Shadgentic's. */
  styles: Record<string, Record<string, { upstream?: string; shadgentic: string; dependencies: string[]; registryDependencies: string[] }>>
  shared: Record<string, { files: { path: string; content: string }[]; dependencies: string[] }>
}

export interface TokenProposal {
  component: string
  /** The component token whose value the team changed. */
  token: string
  /** The token it should point at instead. */
  to: string
  because: string
  /** The project's line it was found on (propose only), for --restore. */
  line?: string
}

export type AdoptStatus = "replaced" | "merged" | "conflicts" | "added"

export interface ComponentResult {
  name: string
  status: AdoptStatus
  content: string
  proposals: TokenProposal[]
  conflicts: number
}

const CANONICAL = { ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" }

/** Class to token: a class's theme variable, through @theme inline, to the variable the code binding maps. */
export function classResolver(codeBinding: Obj, documents: Parameters<typeof themeLines>[1]) {
  const tokenOf = new Map(((codeBinding.tokens ?? []) as Obj[]).filter((m) => m.transform?.params?.name).map((m) => [m.transform.params.name as string, m.token as string]))
  const target = new Map(themeLines(codeBinding, documents).map((l) => /^(--[^:]+):\s*var\((--[^)]+)\);$/.exec(l)).filter(Boolean).map((m) => [m![1]!, m![2]!]))
  const prefixes = [...new Set(Object.values(UTILITY).map((u) => u.prefix))].sort((a, b) => b.length - a.length)
  /** The variant part and the utility prefix of a class (dark:hover:bg-primary: "dark:hover:" and "bg"), with its value. */
  const parse = (cls: string) => {
    if (cls.includes("[") || cls.includes("/")) return undefined
    const at = cls.lastIndexOf(":") + 1
    const core = cls.slice(at)
    const prefix = prefixes.find((p) => core.startsWith(`${p}-`))
    return prefix ? { key: `${cls.slice(0, at)}${prefix}`, prefix, value: core.slice(prefix.length + 1) } : undefined
  }
  const token = (cls: string) => {
    const p = parse(cls)
    if (!p) return undefined
    for (const ns of new Set(Object.values(UTILITY).filter((u) => u.prefix === p.prefix).map((u) => u.ns))) {
      const name = `--${ns}-${p.value.replace(".", "-")}`
      const t = tokenOf.get(target.get(name) ?? name)
      if (t) return t
    }
    return undefined
  }
  return { key: (cls: string) => parse(cls)?.key, token }
}

type Resolver = ReturnType<typeof classResolver>
/** The class-like words of a text. An arbitrary value stays one class, brackets and all: max-md:pb-[max(env(safe-area-inset-bottom),1rem)], [&_svg:not([class*='size-'])]:size-4. */
export function classes(text: string): string[] {
  const out: string[] = []
  let word = ""
  let depth = 0
  for (const ch of text) {
    // Tailwind classes have no whitespace, so whitespace always ends one (an unclosed "[" included).
    if (/\s/.test(ch) || (depth === 0 && /["'`{}(),]/.test(ch))) {
      if (word) out.push(word)
      word = ""
      depth = 0
      continue
    }
    if (ch === "[") depth++
    else if (ch === "]" && depth > 0) depth--
    word += ch
  }
  if (word) out.push(word)
  return out
}
export const minus = (a: string[], b: string[]) => {
  const rest = [...b]
  return a.filter((x) => {
    const i = rest.indexOf(x)
    if (i < 0) return true
    rest.splice(i, 1)
    return false
  })
}

/** Resolves a conflict where the team only swapped value classes that Shadgentic turned into component token classes. */
function resolveHunk(ours: string, base: string, yours: string, r: Resolver, component: string): TokenProposal[] | undefined {
  const removed = minus(classes(base), classes(yours))
  const added = minus(classes(yours), classes(base))
  if (removed.length !== added.length) return undefined
  const fresh = minus(classes(ours), classes(base))
  const proposals: TokenProposal[] = []
  for (const t of added) {
    const key = r.key(t)
    const b = removed.find((x) => key && r.key(x) === key)
    const o = fresh.find((x) => r.key(x) === key && r.token(x)?.startsWith("sg.token.component."))
    const to = r.token(t)
    if (!b || !o || !to) return undefined
    removed.splice(removed.indexOf(b), 1)
    proposals.push({ component, token: r.token(o)!, to, because: `${b} → ${t}` })
  }
  return proposals
}

/** The three-way merge of one component: ours (Shadgentic), base (upstream shadcn/ui), yours (the project's). */
export function mergeComponent(name: string, base: string, ours: string, yours: string, r: Resolver): ComponentResult {
  if (yours === base) return { name, status: "replaced", content: ours, proposals: [], conflicts: 0 }
  const tmp = mkdtempSync(join(tmpdir(), "sg-adopt-"))
  try {
    for (const [f, t] of [["ours", ours], ["base", base], ["yours", yours]] as const) writeFileSync(join(tmp, f), t)
    const out = spawnSync("git", ["merge-file", "-p", "--diff3", "-L", "shadgentic", "-L", "shadcn", "-L", "yours", "ours", "base", "yours"], { cwd: tmp, encoding: "utf8" })
    if (out.status === null || out.status < 0 || out.status > 127) throw new Error(`git merge-file failed for ${name}: ${out.stderr}`)
    const proposals: TokenProposal[] = []
    let conflicts = 0
    const content = out.stdout.replace(/^<<<<<<< shadgentic\n([\s\S]*?)^\|\|\|\|\|\|\| shadcn\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> yours\n/gm, (hunk, o: string, b: string, y: string) => {
      const resolved = resolveHunk(o, b, y, r, name)
      if (!resolved) {
        conflicts++
        return hunk
      }
      proposals.push(...resolved)
      return o
    })
    return { name, status: conflicts ? "conflicts" : "merged", content, proposals, conflicts }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** Where an alias (@/components/ui) points in the project, through tsconfig paths. */
function aliasDir(project: string, alias: string): string {
  const raw = existsSync(join(project, "tsconfig.json")) ? readFileSync(join(project, "tsconfig.json"), "utf8") : "{}"
  // tsconfig allows comments and trailing commas.
  const tsconfig = JSON.parse(raw.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s ?? "").replace(/,(\s*[}\]])/g, "$1")) as Obj
  for (const [from, [to]] of Object.entries((tsconfig.compilerOptions?.paths ?? {}) as Record<string, string[]>)) {
    const prefix = from.replace(/\*$/, "")
    if (to && alias.startsWith(prefix)) return join(project, tsconfig.compilerOptions?.baseUrl ?? ".", to.replace(/\*$/, ""), alias.slice(prefix.length))
  }
  return join(project, alias.replace(/^@\//, existsSync(join(project, "src")) ? "src/" : ""))
}

export interface AdoptOptions {
  /** Write the files; otherwise only report. */
  write: boolean
  /** Also add every Shadgentic component the project doesn't have yet. */
  all: boolean
}

export interface AdoptResult {
  components: ComponentResult[]
  shared: string[]
  dependencies: string[]
  proposals: TokenProposal[]
}

/** A Shadgentic project as adopt and propose read it: its style's components, design system, folders and import aliases. */
export function projectOf(project: string, data: AdoptData, command = "adopt") {
  if (!existsSync(join(project, "components.json"))) throw new Error(`No components.json: ${command} works on a project set up with shadcn/ui.`)
  const shadcn = JSON.parse(readFileSync(join(project, "components.json"), "utf8")) as Obj
  // The project's style picks the files to merge with: a Radix project gets Shadgentic's Radix components.
  const catalog = data.styles[shadcn.style as string]
  if (!catalog) throw new Error(`This project uses the "${shadcn.style}" style; ${command} supports ${Object.keys(data.styles).map((s) => `"${s}"`).join(" and ")}.`)
  const config = readConfig(project)
  if (!config.ok) throw new Error(`Run \`shadgentic init .\` first: ${config.error}`)
  const spec = readSpecification(join(project, config.config.specification))
  const r = classResolver(spec.codeBinding, spec.documents)
  const aliases = { ui: shadcn.aliases?.ui ?? CANONICAL.ui, lib: shadcn.aliases?.lib ?? CANONICAL.lib, hooks: shadcn.aliases?.hooks ?? CANONICAL.hooks }
  const dir = { ui: aliasDir(project, aliases.ui), lib: aliasDir(project, aliases.lib), hooks: aliasDir(project, aliases.hooks) }
  // Imports are compared in canonical form, and written in the project's.
  const toCanonical = (t: string) => t.replaceAll(`${aliases.ui}/`, `${CANONICAL.ui}/`).replaceAll(`${aliases.lib}/`, `${CANONICAL.lib}/`).replaceAll(`${aliases.hooks}/`, `${CANONICAL.hooks}/`)
  const toProject = (t: string) => t.replaceAll(`${CANONICAL.ui}/`, `${aliases.ui}/`).replaceAll(`${CANONICAL.lib}/`, `${aliases.lib}/`).replaceAll(`${CANONICAL.hooks}/`, `${aliases.hooks}/`)
  const present = existsSync(dir.ui) ? readdirSync(dir.ui).filter((f) => f.endsWith(".tsx")).map((f) => f.slice(0, -4)) : []
  return { catalog, config: config.config, spec, r, dir, toCanonical, toProject, present }
}

export function adopt(project: string, data: AdoptData, options: AdoptOptions): AdoptResult {
  const { catalog, r, dir, toCanonical, toProject, present } = projectOf(project, data)
  const results = new Map<string, ComponentResult>()
  for (const name of present.filter((n) => catalog[n])) {
    const c = catalog[name]!
    let yours = toCanonical(readFileSync(join(dir.ui, `${name}.tsx`), "utf8"))
    // The cn import differs between shadcn/ui versions and setups; the upstream file's form is the base.
    const cn = c.upstream ? /import \{ cn \} from "[^"]+"/.exec(c.upstream)?.[0] : undefined
    if (cn) yours = yours.replace(/import \{ cn \} from "[^"]+"/, cn)
    results.set(name, c.upstream ? mergeComponent(name, c.upstream, c.shadgentic, yours, r) : { name, status: "conflicts", content: yours, proposals: [], conflicts: 0 })
  }
  // Components the adopted ones depend on (and, with --all, every other one) are added as they are.
  const wanted = options.all ? Object.keys(catalog) : [...results.keys()]
  const shared = new Set<string>()
  const visit = (name: string) => {
    const c = catalog[name]
    if (!c) return
    if (!results.has(name)) {
      if (present.includes(name)) return
      results.set(name, { name, status: "added", content: c.shadgentic, proposals: [], conflicts: 0 })
    }
    for (const d of c.registryDependencies.map((x) => x.replace(/^@shadgentic\//, ""))) data.shared[d] ? shared.add(d) : visit(d)
  }
  wanted.forEach(visit)
  const components = [...results.values()].sort((a, b) => a.name.localeCompare(b.name))
  const dependencies = [...new Set([...components.flatMap((c) => catalog[c.name]!.dependencies), ...[...shared].flatMap((s) => data.shared[s]!.dependencies)])].sort()
  const proposals = components.flatMap((c) => c.proposals)

  if (options.write) {
    const status = spawnSync("git", ["status", "--porcelain"], { cwd: project, encoding: "utf8" })
    if (status.status !== 0) throw new Error("adopt --write needs a git repository, so every change can be reviewed and undone.")
    if (status.stdout.trim()) throw new Error("Commit or stash your changes first: adopt --write needs a clean working tree, so its changes are one reviewable diff.")
    const write = (path: string, text: string) => {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, toProject(text))
    }
    for (const c of components) write(join(dir.ui, `${c.name}.tsx`), c.content)
    for (const s of shared) for (const f of data.shared[s]!.files) write(join(f.path.startsWith("hooks/") ? dir.hooks : dir.lib, f.path.replace(/^(lib|hooks)\//, "")), f.content)
    if (proposals.length) writeFileSync(join(project, "shadgentic-adopt.json"), `${JSON.stringify({ proposals }, null, 2)}\n`)
  }
  return { components, shared: [...shared].sort(), dependencies, proposals }
}
