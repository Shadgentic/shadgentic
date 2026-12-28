import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { sha256Hex } from "@shadgentic/contracts"
import { apiDigest, extractApi } from "../src/extract-api.ts"
import { loadLock, verifyLock, type Lock } from "../src/lock.ts"

const ROOT = fileURLToPath(new URL("../../..", import.meta.url))
const sha = (s: string) => sha256Hex(new TextEncoder().encode(s))
const COMPONENT = 'export function A({ size = "sm" }: P) { return null }\n'
const PNPM = "\n  pkg@1.0.0:\n    resolution: {integrity: sha512-AAAA}\n"
const APPROVAL = { by: "github:fixture", at: "2026-11-24", evidence: { kind: "pull-request-review", url: "https://github.com/example/repo/pull/1" } }

/** A synthetic repository with one locked file, for exercising each finding. */
function fixture(mutate: (lock: Lock, root: string) => void = () => {}) {
  const root = mkdtempSync(join(tmpdir(), "sg-lock-"))
  const write = (p: string, s: string) => {
    mkdirSync(dirname(join(root, p)), { recursive: true })
    writeFileSync(join(root, p), s)
  }
  write("ui/a.tsx", COMPONENT)
  write("evidence.mjs", "// harness\n")
  const api = extractApi("ui/a.tsx", COMPONENT)
  const lock: Lock = {
    lockVersion: "0.1.0",
    upstreams: [
      {
        id: "x",
        repository: "https://github.com/example/x",
        commit: "0".repeat(40),
        license: "MIT",
        reproduction: { evidence: [{ path: "evidence.mjs", sha256: sha("// harness\n"), description: "Harness." }] },
        files: [
          {
            local: { path: "ui/a.tsx", sha256: sha(COMPONENT) },
            source: { path: "src/a.tsx", sha256: sha("source") },
            registry: { url: "https://example.com/a.json", contentSha256: sha("registry") },
            reproduction: { status: "verified", outputSha256: sha("registry") },
            install: { status: "identical", expectedSha256: sha(COMPONENT) },
            modification: { status: "untouched" },
            api: { digest: apiDigest(api), unresolved: 0 },
          },
        ],
      },
    ],
    packages: [{ name: "pkg", version: "1.0.0", integrity: "sha512-AAAA", license: "MIT" }],
  }
  mutate(lock, root)
  return verifyLock(root, lock, { lockedDirectories: ["ui"], pnpmLock: PNPM }).map((f) => f.code)
}

describe("verifyLock", () => {
  it("passes for a consistent lock", () => expect(fixture()).toEqual([]))

  it.each([
    ["local-changed", (_: Lock, root: string) => writeFileSync(join(root, "ui/a.tsx"), `${COMPONENT}// edit\n`)],
    ["unlocked-file", (_: Lock, root: string) => writeFileSync(join(root, "ui/b.tsx"), COMPONENT)],
    ["evidence-changed", (_: Lock, root: string) => writeFileSync(join(root, "evidence.mjs"), "// changed\n")],
    ["reproduction-inconsistent", (l: Lock) => (l.upstreams[0]!.files[0]!.reproduction.outputSha256 = sha("other"))],
    ["install-inconsistent", (l: Lock) => (l.upstreams[0]!.files[0]!.install.expectedSha256 = sha("other"))],
    ["api-changed", (l: Lock) => (l.upstreams[0]!.files[0]!.api.digest = `sha256:${"0".repeat(64)}`)],
    ["package-changed", (l: Lock) => (l.packages[0]!.integrity = "sha512-BBBB")],
  ])("reports %s", (code, mutate) => expect(fixture(mutate as never)).toContain(code))

  it("reports API drift when a styling API default changes", () => {
    const codes = fixture((_, root) => writeFileSync(join(root, "ui/a.tsx"), COMPONENT.replace('"sm"', '"lg"')))
    expect(codes).toEqual(["api-changed", "local-changed"])
  })

  it("reports a modified file whose patch is missing or changed", () => {
    const codes = fixture((l, root) => {
      writeFileSync(join(root, "ui/a.tsx"), `${COMPONENT}// patched\n`)
      const f = l.upstreams[0]!.files[0]!
      f.local.sha256 = sha(`${COMPONENT}// patched\n`)
      f.modification = { status: "visual-only", patch: { path: "patches/a.patch", sha256: sha("patch") }, summary: "Visual." }
    })
    expect(codes).toContain("patch-missing")
  })
})

describe("loadLock", () => {
  it("validates the committed lock", () => {
    const { lock, findings } = loadLock(ROOT, "packages/specification/upstream.lock.json")
    expect(findings).toEqual([])
    expect(lock!.upstreams.map((u) => u.id)).toEqual(["shadcn-ui", "ai-elements"])
  })

  it("rejects local modifications without approval evidence", () => {
    const root = mkdtempSync(join(tmpdir(), "sg-lock-schema-"))
    const lock = JSON.parse(readFileSync(join(ROOT, "packages/specification/upstream.lock.json"), "utf8"))
    const modified = lock.upstreams[1].files.find((f: { modification: { status: string } }) => f.modification.status === "functional-extension")
    delete modified.modification.approval
    writeFileSync(join(root, "lock.json"), JSON.stringify(lock))
    expect(loadLock(root, "lock.json").findings.map((f) => f.code)).toContain("schema")
    modified.modification.approval = APPROVAL
    writeFileSync(join(root, "lock.json"), JSON.stringify(lock))
    expect(loadLock(root, "lock.json").findings).toEqual([])
  })

  it("requires lock 0.1.1 for per-file run times", () => {
    const root = mkdtempSync(join(tmpdir(), "sg-lock-version-"))
    const lock = JSON.parse(readFileSync(join(ROOT, "packages/specification/upstream.lock.json"), "utf8"))
    // A per-file run time (0.1.1); the current pin records none (reproduction not run at c666d3c).
    const f = lock.upstreams[0].files[0]
    f.reproduction = { status: "verified", outputSha256: f.registry.contentSha256, ranAt: "2026-11-27T00:00:00Z" }
    lock.lockVersion = "0.1.0"
    writeFileSync(join(root, "lock.json"), JSON.stringify(lock))
    expect(loadLock(root, "lock.json").findings.map((f) => f.code)).toContain("schema")
  })
})
