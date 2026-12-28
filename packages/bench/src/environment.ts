// The exact environment a benchmark ran in: hardware, OS, runtime and toolchain versions.

import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { cpus, platform, release, totalmem, type as osType, arch } from "node:os"
import { join } from "node:path"

/** Toolchain packages whose exact locked versions can influence measured work. */
const TOOLCHAIN = ["typescript", "vitest", "turbo", "next", "tailwindcss", "@tailwindcss/node", "@tailwindcss/postcss", "@base-ui/react", "ajv", "tailwind-merge", "class-variance-authority", "lightningcss"]

const run = (cmd: string, args: string[], cwd: string) => {
  try {
    return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
  } catch {
    return null
  }
}

/** Locked versions from pnpm-lock.yaml (`/<name>@<version>` package keys), sorted. */
export function lockedVersions(lockText: string, names: readonly string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
    const found = new Set<string>()
    for (const m of lockText.matchAll(new RegExp(`^  '?${escaped}@([0-9][^:'(]*)`, "gm"))) found.add(m[1]!)
    if (found.size) out[name] = [...found].sort()
  }
  return out
}

export function environment(repo: string) {
  const c = cpus()
  return {
    hardware: { cpu: c[0]?.model ?? "unknown", logicalCores: c.length, memoryBytes: totalmem(), arch: arch() },
    os: { type: osType(), platform: platform(), release: release(), version: run("sw_vers", ["-productVersion"], repo) ?? run("uname", ["-v"], repo) },
    runtime: { node: process.version, v8: process.versions.v8, pnpm: run("pnpm", ["--version"], repo) },
    toolchain: lockedVersions(readFileSync(join(repo, "pnpm-lock.yaml"), "utf8"), TOOLCHAIN),
    repository: { commit: run("git", ["rev-parse", "HEAD"], repo), dirty: (run("git", ["status", "--porcelain"], repo) ?? "") !== "" },
    ci: Boolean(process.env.CI),
  }
}
