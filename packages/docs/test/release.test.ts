import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv2020 } from "ajv/dist/2020.js"
import { describe, expect, it } from "vitest"
import { ARTIFACT_MANIFEST, buildRelease, generateDocs, RELEASE_MANIFEST, releaseTargets, scanOutput, serialize, verifyRelease, type BlockerInput, type LockInput } from "../src/index.ts"
import { fixture, publishAll, root, specification } from "./support.ts"

const ajv = new Ajv2020({ strict: true, allErrors: true })
for (const s of ["mapping-index", "artifact-manifest"]) ajv.addSchema(JSON.parse(readFileSync(join(root, `schemas/${s}.schema.json`), "utf8")))
const validateRelease = ajv.compile(JSON.parse(readFileSync(join(root, "schemas/release-manifest.schema.json"), "utf8")))

/** Synthetic lock: one reproduced upstream file for the fixture Button's upstream item. */
const LOCK: LockInput = {
  upstreams: [
    {
      id: "shadcn-ui",
      repository: "https://github.com/example/fixture-upstream",
      commit: "0123456789abcdef0123456789abcdef01234567",
      license: "MIT",
      files: [
        {
          local: { path: "fixture/button.tsx" },
          source: { path: "registry/button.tsx", sha256: "a".repeat(64) },
          registry: { url: "https://registry.example/r/button.json", contentSha256: "b".repeat(64) },
          reproduction: { status: "verified" },
        },
      ],
    },
  ],
}
const RESOLVED: BlockerInput[] = [{ id: "OI-004", title: "Licensing and publication approval", status: "resolved", blocksRelease: true }]
// Token-level upstream rights: the set is Apache-2.0, one upstream-derived token keeps MIT.
const licensed = (name: string, doc: Record<string, any>) => {
  publishAll()(name, doc)
  if (name === "tokens") {
    doc.license = { spdx: "Apache-2.0" }
    doc.tokens[0].license = { spdx: "MIT" }
    doc.tokens[0].provenance = { class: "upstream-derived", sources: [{ project: "example/fixture-upstream", revision: "v1.0.0", path: "theme.css", license: "MIT" }] }
  }
}
const release = (over: Partial<Parameters<typeof buildRelease>[0]> = {}, edit = licensed) =>
  buildRelease({ generated: generateDocs(fixture(edit)), version: "1.0.0", lock: LOCK, blockers: RESOLVED, ...over })
const ok = (r: ReturnType<typeof buildRelease>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}
const candidate = ok(release())

describe("release candidate from synthetic authorized fixtures", () => {
  it("resolves an upstream item only in the registry the contract names (an item of the same name elsewhere is not counted)", () => {
    const other = { ...LOCK.upstreams[0]!, id: "ai-elements", files: LOCK.upstreams[0]!.files.map((f) => ({ ...f, local: { path: "other/button.tsx" }, registry: { ...f.registry, url: "https://other.example/registry/button.json" } })) }
    expect(release({ lock: { upstreams: [...LOCK.upstreams, other] } }).ok).toBe(true)
    expect(release({ lock: { upstreams: [other] } })).toMatchObject({ ok: false, errors: [expect.stringMatching(/resolves to 0 locked files/)] })
  })

  it("contains the public artifact tree and a release manifest conforming to its schema", () => {
    expect(Object.keys(candidate.files).sort()).toEqual([...candidate.manifest.files.map((f) => f.path), RELEASE_MANIFEST].sort())
    expect(candidate.files[ARTIFACT_MANIFEST]).toBeDefined()
    expect(validateRelease(candidate.manifest), JSON.stringify(validateRelease.errors)).toBe(true)
  })

  it("keeps release, release format, artifact format, schema and contract versions independent", () => {
    expect(candidate.manifest.versions).toMatchObject({ release: "1.0.0", releaseFormat: "1", artifactFormat: "1" })
    expect(candidate.manifest.versions.contracts.every((c) => c.version === "0.1.0")).toBe(true)
    expect(candidate.manifest.versions.schemas.length).toBeGreaterThan(0)
  })

  it("preserves token-level upstream licensing next to document licenses", () => {
    const tokenSet = "artifacts/v1/contracts/sg.tokenset.fixture/0.1.0.json"
    expect(candidate.manifest.licenses.find((l) => l.spdx === "MIT")!.artifacts).toContain(tokenSet)
    expect(candidate.manifest.licenses.find((l) => l.spdx === "Apache-2.0")!.artifacts).toContain(tokenSet)
  })

  it("records upstream references and keeps registry metadata non-installable", () => {
    expect(candidate.manifest.upstreams).toEqual([expect.objectContaining({ id: "shadcn-ui", commit: LOCK.upstreams[0]!.commit, items: [expect.objectContaining({ item: "button", reproduction: "verified" })] })])
    expect(candidate.manifest.registry).toMatchObject({ installable: false, items: [{ contract: "sg.component.fixture-button", upstream: "shadcn-ui", item: "button" }] })
  })

  it("is deterministic and independently verifiable, identically for the website and the releases repository", () => {
    const again = ok(buildRelease({ generated: generateDocs([...fixture(licensed)].reverse()), version: "1.0.0", lock: LOCK, blockers: RESOLVED }))
    expect(again.candidateDigest).toBe(candidate.candidateDigest)
    expect(verifyRelease(candidate.files)).toEqual([])
    const targets = releaseTargets(candidate.files, "1.0.0")
    expect(Object.values(targets.website)).toEqual(Object.values(targets["releases-repository"]))
    expect(Object.keys(targets.website)[0]).toMatch(/^releases\/1\.0\.0\//)
  })

  it("contains no private identifiers, approval identities, evidence URLs or internal data", () => {
    const all = Object.values(candidate.files).join("\n")
    for (const banned of ["fixture-reviewer", "github.com/example/fixture/pull", "\"approval\"", "VariableID", "FIXTUREfileKEY", '"private"', "Internal audience"]) expect(all).not.toContain(banned)
    const sensitive = (generateDocs(fixture(licensed)) as Extract<ReturnType<typeof generateDocs>, { ok: true }>).sensitive
    for (const [name, text] of Object.entries(candidate.files)) expect(scanOutput(name, text, sensitive)).toEqual([])
  })
})

describe("publication gates reject", () => {
  const errors = (r: ReturnType<typeof buildRelease>) => (r.ok ? [] : r.errors).join("\n")

  it("unresolved release blockers", () => {
    expect(errors(release({ blockers: [{ ...RESOLVED[0]!, status: "open" }] }))).toContain("OI-004 blocks release and is open")
  })

  it("a missing or non-semantic release version", () => {
    expect(errors(release({ version: "" }))).toContain("is missing or not semantic")
    expect(errors(release({ version: "v1" }))).toContain("is missing or not semantic")
  })

  it("internal generations", () => {
    expect(errors(release({ generated: generateDocs(fixture(licensed), { audience: "internal" }) }))).toContain('only from public generation, not "internal"')
  })

  it("an empty publication", () => {
    expect(errors(release({}, () => {}))).toContain("No documents are authorized for publication.")
  })

  it("unresolved, ambiguous or unreproduced upstream references", () => {
    expect(errors(release({ lock: { upstreams: [] } }))).toContain("resolves to 0 locked files")
    const twice = { upstreams: [{ ...LOCK.upstreams[0]!, files: [LOCK.upstreams[0]!.files[0]!, { ...LOCK.upstreams[0]!.files[0]!, local: { path: "fixture/button-copy.tsx" } }] }] }
    expect(errors(release({ lock: twice }))).toContain("resolves to 2 locked files")
    const pending = { upstreams: [{ ...LOCK.upstreams[0]!, files: [{ ...LOCK.upstreams[0]!.files[0]!, reproduction: { status: "pending" } }] }] }
    expect(errors(release({ lock: pending }))).toContain("is not reproduced (pending)")
  })

  it("an incomplete authorization closure", () => {
    expect(errors(release({}, (n, d) => publishAll(["tokens"])(n, d)))).toMatch(/depends on unpublished/)
  })

  it("unapproved licenses (through validation, never a separate licensing check)", () => {
    expect(errors(release({}, (n, d) => (licensed(n, d), n === "button" && (d.license = { spdx: "LicenseRef-Shadgentic" }))))).toMatch(/SG-L/)
  })
})

describe("release verification rejects", () => {
  const tamper = (edit: (f: Record<string, string>) => void) => {
    const f = { ...candidate.files }
    edit(f)
    return verifyRelease(f).join("\n")
  }
  const button = "artifacts/v1/contracts/sg.component.fixture-button/0.1.0.json"

  it("a modified, extra or missing file", () => {
    expect(tamper((f) => (f[button] = f[button]!.replace("0.1.0", "0.1.1")))).toContain("does not match its release digest")
    expect(tamper((f) => (f["artifacts/v1/extra.json"] = "{}\n"))).toContain("not listed in the release manifest")
    expect(tamper((f) => delete f[button])).toContain("is listed but missing")
  })

  it("a manifest that claims installable registry items or disagrees with the artifact manifest", () => {
    const edit = (change: (m: Record<string, any>) => void) =>
      tamper((f) => {
        const m = JSON.parse(f[RELEASE_MANIFEST]!)
        change(m)
        f[RELEASE_MANIFEST] = serialize(m)
      })
    expect(edit((m) => (m.registry.installable = true))).toContain("must not be installable")
    expect(edit((m) => m.artifacts.pop())).toContain("release and artifact manifests disagree")
  })
})

describe("the real specification", () => {
  // Licensing and publication were approved (OI-004 resolved, MIT) and the upstream reproduction at the
  // current pin is verified (OI-054 resolved): what remains is the upstream lock, which the dry-run CLI
  // loads and verifies (without it every contract is unlocked).
  it("is blocked only by its upstream lock when none is given", () => {
    const blockers = JSON.parse(readFileSync(join(root, "../../tools/tracking/outstanding.json"), "utf8")).items as BlockerInput[]
    const r = buildRelease({ generated: generateDocs(specification()), version: "0.1.0", lock: { upstreams: [] }, blockers })
    const errors = r.ok ? [] : r.errors
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.filter((e) => !/resolves to 0 locked files/.test(e))).toEqual([])
  }, 60_000)

  it("fails validation if its documents were published under the draft LicenseRef-Shadgentic", () => {
    const draft = specification().map((d) => ({ ...d, content: d.content.replace(/"spdx":\s*"MIT"/, '"spdx": "LicenseRef-Shadgentic"') }))
    const r = generateDocs(draft)
    expect(r.ok ? [] : r.errors.join("\n")).toMatch(/SG-L/)
  }, 60_000)

  it("is rejected by the dry-run CLI without a semantic version, which writes nothing", () => {
    const r = spawnSync(process.execPath, [join(root, "scripts/release.ts"), "--version", "next"], { encoding: "utf8", env: { ...process.env, CI: "", VERCEL: "" } })
    expect(r.status).toBe(1)
    expect(`${r.stdout}${r.stderr}`).toContain('Release version "next" is missing or not semantic.')
  }, 120_000)
})
