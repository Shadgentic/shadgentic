import { describe, expect, it } from "vitest"
import {
  isForbiddenPublicKey,
  isPublicProjection,
  parseStrictJson,
  projectPublic,
  publicationAllowlists,
  type JsonValue,
  type PublicationAllowlists,
} from "@shadgentic/contracts"
import { buildMappingIndex, validateDocuments, type InputDocument } from "../src/index.ts"
import { FIXTURES, loadCase } from "./helpers.ts"
import { children, reachableKeys, rootOf } from "./support/schema-walk.ts"

const valid = loadCase(`${FIXTURES}valid/bindings`).inputs
const parse = (i: InputDocument) => (parseStrictJson(i.content) as { ok: true; value: { [k: string]: JsonValue } }).value
const doc = (path: string) => parse(valid.find((i) => i.path === path)!)
const replace = (inputs: InputDocument[], path: string, f: (d: { [k: string]: JsonValue }) => void) =>
  inputs.map((i) => {
    if (i.path !== path) return i
    const d = parse(i)
    f(d)
    return { path: i.path, content: `${JSON.stringify(d, null, 2)}\n` }
  })

describe("publication allowlists", () => {
  const kinds = Object.entries(publicationAllowlists.kinds)

  it("are versioned and use no recursive wildcards", () => {
    expect(publicationAllowlists.version).toMatch(/^\d+\.\d+\.\d+$/)
    for (const [, list] of kinds) for (const p of [...list.include, ...list.exclude]) expect(p).not.toContain("**")
  })

  it("cover every schema path of every kind, by inclusion or explicit exclusion", () => {
    const uncovered: string[] = []
    for (const [kind, list] of kinds) {
      const patterns = [...list.include, ...list.exclude].map((p) => p.split("/").slice(1))
      const walk = (schemas: [Record<string, unknown>, string][], path: string[], depth: number) => {
        const merged = new Map<string, [Record<string, unknown>, string][]>()
        for (const [s, b] of schemas) for (const [k, v] of children(s, b)) merged.set(k, [...(merged.get(k) ?? []), ...v])
        for (const [k, next] of merged) {
          const p = [...path, k]
          const exact = patterns.some((q) => q.length === p.length && q.every((seg, i) => seg === p[i]))
          if (exact) continue
          const prefix = patterns.some((q) => q.length > p.length && p.every((seg, i) => q[i] === seg))
          if (prefix && depth < 12) walk(next, p, depth + 1)
          else uncovered.push(`${kind}: /${p.join("/")}`)
        }
      }
      walk([rootOf(kind, "document")], [], 0)
    }
    expect(uncovered).toEqual([])
  })

  it("include only subtrees that contain no forbidden keys", () => {
    const violations: string[] = []
    for (const [kind, list] of kinds) {
      for (const pattern of list.include) {
        let level: [Record<string, unknown>, string][] = [rootOf(kind, "document")]
        for (const seg of pattern.split("/").slice(1)) level = level.flatMap(([s, b]) => children(s, b).get(seg) ?? [])
        const last = pattern.split("/").pop()!
        for (const [s, b] of level) {
          for (const [key, parent] of [[last, undefined] as [string, undefined], ...reachableKeys(s, b)]) {
            if (isForbiddenPublicKey(key, parent)) violations.push(`${kind} ${pattern}: ${parent ?? ""}/${key}`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })
})

describe("projectPublic", () => {
  it("drops everything not allowlisted (fail closed)", () => {
    const figma = doc("binding-figma.json")
    ;(figma.library as { [k: string]: JsonValue }).secretField = "zzz-should-not-appear"
    figma.unknownTopLevel = { nested: "zzz-should-not-appear" }
    const r = projectPublic(figma)
    expect(r.ok).toBe(true)
    const text = JSON.stringify(r.ok && r.projection.document)
    expect(text).not.toContain("zzz-should-not-appear")
    expect(text).not.toMatch(/"private"|"approval"|"visibility"|"publication"/)
  })

  it("keeps an allowlisted array that is empty in the source as an empty array, still without private fields", () => {
    const figma = doc("binding-figma.json")
    const components = figma.components as { [k: string]: JsonValue }[]
    components[0] = { ...components[0]!, properties: [] }
    const r = projectPublic(figma)
    expect(r.ok).toBe(true)
    const projected = r.ok ? (r.projection.document.components as { [k: string]: JsonValue }[])[0]! : {}
    expect(projected.properties).toEqual([])
    expect(JSON.stringify(projected)).not.toMatch(/"private"|"propertyId"|"setKey"|"nodeId"/)
  })

  it("refuses unknown kinds", () => {
    expect(projectPublic({ kind: "widget", id: "sg.x.y" })).toEqual({ ok: false, reason: "unknown-kind", pointers: [] })
  })

  it("issues projections that cannot be forged", () => {
    const r = projectPublic(doc("binding-code.json"))
    expect(r.ok && isPublicProjection(r.projection)).toBe(true)
    expect(isPublicProjection({ ...(r.ok ? r.projection : {}) })).toBe(false)
  })
})

describe("publication diagnostics", () => {
  const withAllowlist = (mutate: (a: PublicationAllowlists) => void) => {
    const a = structuredClone(publicationAllowlists) as PublicationAllowlists
    mutate(a)
    return validateDocuments(valid, { publicationAllowlists: a })
  }

  it("SG-V005: an allowlist that would publish forbidden keys is refused", () => {
    const report = withAllowlist((a) => a.kinds["binding.figma"]!.include.push("/library/private"))
    expect(report.diagnostics.map((d) => d.code)).toContain("SG-V005")
  })

  it("SG-V003: a projection that violates its public output schema is rejected", () => {
    const report = withAllowlist((a) => {
      a.kinds["binding.code"]!.include = a.kinds["binding.code"]!.include.filter((p) => p !== "/id")
    })
    expect(report.diagnostics.filter((d) => d.path === "binding-code.json").map((d) => d.code)).toContain("SG-V003")
  })

  it("SG-V004: seeded private strings never reach projections or the index, and are caught when planted in public fields", () => {
    let seed = 7
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31)
    for (let round = 0; round < 20; round++) {
      const secret = `zz${next().toString(36)}${next().toString(36)}`.slice(0, 16)
      const seeded = replace(valid, "binding-figma.json", (d) => {
        ;((d.library as { [k: string]: JsonValue }).private as { [k: string]: JsonValue }).fileKey = secret
      })
      const index = buildMappingIndex(seeded, { owner: "shadgentic:sg", audience: "internal" })
      expect(index.ok && JSON.stringify(index.index)).not.toContain(secret)
      expect(validateDocuments(seeded).summary.errors).toBe(0)

      const planted = replace(seeded, "binding-code.json", (d) => {
        d.description = `Mirrors ${secret} library`
      })
      const report = validateDocuments(planted)
      expect(report.diagnostics.some((d) => d.code === "SG-V004" && d.path === "binding-code.json")).toBe(true)
      expect(buildMappingIndex(planted, { owner: "shadgentic:sg", audience: "internal" }).ok).toBe(false)
    }
  })
})

describe("publication authorization", () => {
  const publish = (inputs: InputDocument[]) =>
    inputs.map((i) => ({ path: i.path, content: i.content.replace(/"status": "draft"/g, '"status": "published"') }))

  it("is separate from sanitization", () => {
    const report = validateDocuments(valid)
    for (const d of report.documents) expect(d.publication).toEqual({ projection: "valid", authorized: false })
  })

  it("requires an explicit grant for organization bindings; owner filtering is not authorization", () => {
    const published = publish(valid)
    const report = validateDocuments(published)
    expect(report.summary.errors).toBe(0)
    const auth = Object.fromEntries(report.documents.map((d) => [d.path, d.publication!.authorized]))
    expect(auth["binding-figma.json"]).toBe(true)
    expect(auth["binding-figma-acme.json"]).toBe(false)
    const acmePublic = buildMappingIndex(published, { owner: "organization:acme", audience: "public" })
    expect(acmePublic.ok && acmePublic.index.bindings).toEqual([])

    const granted = replace(published, "binding-figma-acme.json", (d) => {
      d.publication = {
        audience: "public",
        approval: { by: "github:acme-owner", at: "2026-11-24", evidence: { kind: "pull-request-review", url: "https://github.com/example/acme/pull/2" } },
      }
    })
    const grantedIndex = buildMappingIndex(granted, { owner: "organization:acme", audience: "public" })
    expect(grantedIndex.ok && grantedIndex.index.bindings.map((b) => b.id)).toEqual(["sg.binding.figma.acme-library"])
    expect(JSON.stringify(grantedIndex.ok && grantedIndex.index)).not.toContain("github:acme-owner")
  })
})
