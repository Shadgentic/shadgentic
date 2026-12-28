// Upstream lock validation and offline verification (docs/specs/upstream-verification.md).
// Verification never updates the lock: changed hashes are reported, and modification status
// and approval are edited by people, so a hash update can never authorize a functional change.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv2020 } from "ajv/dist/2020.js"
import { artifactSchemas, commonSchema, parseStrictJson, sha256Hex } from "@shadgentic/contracts"
import { apiDigest, extractApi } from "./extract-api.ts"

export interface LockFile {
  local: { path: string; sha256: string }
  source: { path: string; sha256: string }
  registry: { url: string; contentSha256: string }
  reproduction: { status: "verified" | "mismatch" | "not-run"; outputSha256?: string }
  install: { status: "identical" | "differs" | "not-run"; expectedSha256?: string }
  modification: { status: "untouched" | "visual-only" | "functional-extension"; patch?: { path: string; sha256: string }; summary?: string }
  api: { digest: string; unresolved: number }
}
export interface Upstream {
  id: string
  repository: string
  commit: string
  license: string
  reproduction: { evidence: { path: string; sha256: string; description: string }[] }
  files: LockFile[]
}
export interface Lock {
  lockVersion: string
  upstreams: Upstream[]
  packages: { name: string; version: string; integrity: string; license: string }[]
}

export interface Finding {
  code:
    | "schema"
    | "local-changed"
    | "local-missing"
    | "unlocked-file"
    | "patch-missing"
    | "patch-changed"
    | "api-changed"
    | "reproduction-inconsistent"
    | "install-inconsistent"
    | "evidence-changed"
    | "package-changed"
  path: string
  message: string
}

const sha = (bytes: Uint8Array) => sha256Hex(bytes)

export function loadLock(root: string, lockPath: string): { lock?: Lock; findings: Finding[] } {
  const text = readFileSync(join(root, lockPath), "utf8")
  const parsed = parseStrictJson(text)
  if (!parsed.ok) return { findings: parsed.issues.map((i) => ({ code: "schema", path: lockPath, message: i.message })) }
  const ajv = new Ajv2020({ strict: true, allErrors: true })
  ajv.addSchema(commonSchema)
  const validate = ajv.compile(artifactSchemas.upstreamLock)
  if (!validate(parsed.value)) {
    return { findings: (validate.errors ?? []).map((e) => ({ code: "schema", path: `${lockPath}#${e.instancePath}`, message: `${e.keyword}: ${e.message ?? ""}` })) }
  }
  return { lock: parsed.value as unknown as Lock, findings: [] }
}

/** Verifies local files against the lock. Pure with respect to the lock: never writes. */
export function verifyLock(root: string, lock: Lock, options: { lockedDirectories: string[]; pnpmLock: string }): Finding[] {
  const findings: Finding[] = []
  const read = (p: string): Buffer | undefined => {
    try {
      return readFileSync(join(root, p))
    } catch {
      return undefined
    }
  }

  const locked = new Set<string>()
  for (const upstream of lock.upstreams) {
    for (const ev of upstream.reproduction.evidence) {
      if (ev.path.startsWith("upstream:")) continue
      const bytes = read(ev.path)
      if (!bytes || sha(bytes) !== ev.sha256) findings.push({ code: "evidence-changed", path: ev.path, message: "Local evidence file is missing or differs from its recorded hash." })
    }
    for (const f of upstream.files) {
      locked.add(f.local.path)
      const bytes = read(f.local.path)
      if (!bytes) {
        findings.push({ code: "local-missing", path: f.local.path, message: "Locked file is missing." })
        continue
      }
      if (sha(bytes) !== f.local.sha256) {
        findings.push({ code: "local-changed", path: f.local.path, message: "Local file differs from the lock. Update the lock deliberately, with approval for functional changes." })
      }
      if (f.reproduction.status === "verified" && f.reproduction.outputSha256 !== f.registry.contentSha256) {
        findings.push({ code: "reproduction-inconsistent", path: f.local.path, message: "Reproduction is marked verified but its output hash differs from the registry content." })
      }
      if (f.reproduction.status === "mismatch" && f.reproduction.outputSha256 === f.registry.contentSha256) {
        findings.push({ code: "reproduction-inconsistent", path: f.local.path, message: "Reproduction is marked mismatch but its output hash equals the registry content." })
      }
      const untouched = f.modification.status === "untouched"
      if (untouched && f.install.expectedSha256 !== f.local.sha256) {
        findings.push({ code: "install-inconsistent", path: f.local.path, message: "Untouched file must equal the installed upstream file." })
      }
      if (!untouched && f.install.expectedSha256 === f.local.sha256) {
        findings.push({ code: "install-inconsistent", path: f.local.path, message: "File is marked modified but equals the installed upstream file." })
      }
      if (f.modification.patch) {
        const patch = read(f.modification.patch.path)
        if (!patch) findings.push({ code: "patch-missing", path: f.modification.patch.path, message: "Recorded patch is missing." })
        else if (sha(patch) !== f.modification.patch.sha256) findings.push({ code: "patch-changed", path: f.modification.patch.path, message: "Patch differs from its recorded hash." })
      }
      const api = extractApi(f.local.path, bytes.toString("utf8"))
      if (apiDigest(api) !== f.api.digest || api.unresolved.length !== f.api.unresolved) {
        findings.push({ code: "api-changed", path: f.local.path, message: "Extracted API differs from the lock." })
      }
    }
  }

  for (const dir of options.lockedDirectories) {
    for (const name of readdirSync(join(root, dir)).sort()) {
      const p = `${dir}/${name}`
      if (/\.tsx?$/.test(name) && !locked.has(p)) findings.push({ code: "unlocked-file", path: p, message: "File in a locked directory has no lock entry." })
    }
  }

  for (const pkg of lock.packages) {
    const entry = new RegExp(`\\n  '?${pkg.name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}@${pkg.version.replace(/\./g, "\\.")}'?:\\n    resolution: \\{integrity: ([^}]+)\\}`).exec(options.pnpmLock)
    if (!entry || entry[1]!.trim() !== pkg.integrity) {
      findings.push({ code: "package-changed", path: `${pkg.name}@${pkg.version}`, message: "Package integrity differs from pnpm-lock.yaml." })
    }
  }

  return findings.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.code < b.code ? -1 : 1))
}
