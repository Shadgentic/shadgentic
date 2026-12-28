// Change-aware verification level (acceleration plan, M1). Conservative and fail-closed: a change
// gets less than full verification only when every changed path is positively known not to be
// read by anything that level skips. Anything unknown, ambiguous or unreadable is `full`.
//   node tools/ci/classify.mts <base-sha> <head-sha>   prints the level; writes `level=` to $GITHUB_OUTPUT
//
//   docs  only prose under docs/{adr,discovery,plans,specs,benchmarks}/ (no code reads it)
//   app   docs paths plus files of leaf applications that no workspace package depends on and that
//         no specification task reads (apps/studio, apps/figma-plugin); never manifests or lockfiles
//   full  everything else
//   main  every push to main: the quick checks (static and tests). The merge gate (merge.mts) merges a
//         pull request only once its head contains the current main tip and passed its level, so what
//         lands on main is the code that pull request's run already verified.

import { execFileSync } from "node:child_process"
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

export type Level = "docs" | "app" | "full" | "main"
export const LEVELS: readonly Level[] = ["docs", "app", "full", "main"]

const DOCS = /^docs\/(adr|discovery|plans|specs|benchmarks)\/.+\.md$/
/** Leaf applications: their sources are read by no other package and by no specification task. */
export const LEAF_APPS = ["apps/studio", "apps/figma-plugin"] as const

export interface Workspace {
  /** Workspace package directory → its package name and every workspace dependency name it declares. */
  packages: Map<string, { name: string; deps: string[] }>
}

/** The leaf apps present in the workspace that no other workspace package depends on. */
export function leafApps(ws: Workspace): string[] {
  return LEAF_APPS.filter((dir) => {
    const pkg = ws.packages.get(dir)
    if (!pkg) return false
    return ![...ws.packages.entries()].some(([d, p]) => d !== dir && p.deps.includes(pkg.name))
  })
}

export function classify(paths: readonly string[], ws: Workspace, labels: readonly string[] = []): { level: Level; reasons: string[] } {
  if (!paths.length) return { level: "full", reasons: ["no changed paths (fail closed)"] }
  // The merge gate requires full verification for milestone PRs (merge.mts).
  if (labels.includes("milestone")) return { level: "full", reasons: ["milestone label: always full"] }
  const leaves = leafApps(ws)
  const reasons: string[] = []
  let level: Level = "docs"
  for (const p of paths) {
    if (DOCS.test(p) && !p.split("/").includes("..")) continue
    const leaf = leaves.find((dir) => p.startsWith(`${dir}/`))
    // A manifest change alters the lockfile and dependency graph: never below full.
    if (leaf && !/(^|\/)package\.json$/.test(p) && !p.split("/").includes("..")) {
      level = "app"
      continue
    }
    reasons.push(`${p}: outside the docs and leaf-app rules`)
  }
  return reasons.length ? { level: "full", reasons } : { level, reasons: [] }
}

/** The leaf apps a classification at `app` must test. */
export function changedApps(paths: readonly string[]): string[] {
  return LEAF_APPS.filter((dir) => paths.some((p) => p.startsWith(`${dir}/`)))
}

export function readWorkspace(repo: string): Workspace {
  const packages = new Map<string, { name: string; deps: string[] }>()
  for (const group of ["apps", "packages"]) {
    for (const d of readdirSync(join(repo, group), { withFileTypes: true })) {
      const file = join(repo, group, d.name, "package.json")
      if (!d.isDirectory() || !existsSync(file)) continue
      const pkg = JSON.parse(readFileSync(file, "utf8"))
      const deps = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies })
        .filter(([, v]) => String(v).startsWith("workspace:"))
        .map(([k]) => k)
      packages.set(`${group}/${d.name}`, { name: pkg.name, deps })
    }
  }
  return { packages }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const repo = fileURLToPath(new URL("../..", import.meta.url))
  const [base, head] = process.argv.slice(2)
  let result: { level: Level; reasons: string[] }
  let paths: string[] = []
  if (process.env.GITHUB_EVENT_NAME === "push") result = { level: "main", reasons: ["push to main: the quick checks; the pull request ran its level on this code"] }
  else if (process.env.GITHUB_EVENT_NAME && process.env.GITHUB_EVENT_NAME !== "pull_request") result = { level: "full", reasons: [`${process.env.GITHUB_EVENT_NAME} event: always full`] }
  else if (!base || !head || !/^[0-9a-f]{40}$/.test(base) || !/^[0-9a-f]{40}$/.test(head)) result = { level: "full", reasons: ["base or head commit missing or malformed (fail closed)"] }
  else {
    try {
      paths = execFileSync("git", ["diff", "--name-only", "--no-renames", `${base}...${head}`], { cwd: repo, encoding: "utf8" }).split("\n").filter(Boolean)
      result = classify(paths, readWorkspace(repo), (process.env.LABELS ?? "").split(",").filter(Boolean))
    } catch (e) {
      result = { level: "full", reasons: [`diff failed: ${(e as Error).message.split("\n")[0]} (fail closed)`] }
    }
  }
  const apps = result.level === "app" ? changedApps(paths) : []
  process.stdout.write(`Verification level: ${result.level} (${paths.length} changed paths)${apps.length ? `; apps: ${apps.join(", ")}` : ""}\n${result.reasons.slice(0, 20).map((r) => `  ${r}\n`).join("")}`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `level=${result.level}\napps=${apps.map((a) => `./${a}`).join(" ")}\n`)
}
