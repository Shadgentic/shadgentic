import { spawnSync } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { editJson, mirror as createMirror, removeLater } from "./support/mirror.ts"
import { CACHE_FORMAT, DEFAULT_BUDGET_BYTES, evidenceCache, keyOf, sha256, type Manifest } from "../src/evidence-cache.ts"
import { evidenceRegistry } from "../src/evidence/registry.ts"
import { buttonCodeEvidence, buttonFigmaEvidence, EVIDENCE_REGISTRY, isCodeParityCore, isFigmaParity, parityManifests as manifestsByKind, parityProvider, platformVersions, tokenSetClosure, toolchainVersions, type ParityTimings } from "../src/parity-evidence.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const temp = (name: string) => mkdtempSync(join(tmpdir(), `sg-${name}-`))
const created: string[] = []
/** Button's two registered manifests by platform. */
// Button's evidence only: the token-set tests assert Button's manifests, and building every
// registered component's manifest would make their cost grow with each onboarded component.
const BUTTON_ONLY = evidenceRegistry([buttonCodeEvidence, buttonFigmaEvidence])
const parityManifests = (spec: string) => {
  const m = manifestsByKind(spec, BUTTON_ONLY)
  return { code: m["button-code-parity-core"]!, figma: m["button-figma-parity"]! }
}
afterAll(() => {
  removeLater(created)
})

const mirror = () => createMirror(created)

describe("parity evidence cache: execution", () => {
  // Each test runs the parity engines at most once; reports carry over in order.
  const dir = temp("cache")
  created.push(dir)
  type Provider = ReturnType<typeof parityProvider>
  const all = (p: Provider) => p.pairs.filter((x) => x.component === "sg.component.button")
  const reports = (p: Provider) => all(p).map((x) => JSON.stringify(p.evaluate(x.component, x.binding)))
  let reference: string[] = []
  const run = async (cache: { dir: string } | false) => {
    const timings: ParityTimings[] = []
    const p = parityProvider(root, { cache, timings })
    await p.prepare(all(p))
    return { hits: timings.map((t) => t.hit), reports: reports(p) }
  }

  it("computes the uncached reference reports", async () => {
    reference = (await run(false)).reports
    expect(reference).toHaveLength(2)
  })

  it("misses a cold cache, writing entries, with byte-identical reports", async () => {
    const cold = await run({ dir })
    expect(cold.hits).toEqual([false, false])
    expect(cold.reports).toEqual(reference)
    expect(readdirSync(dir).filter((f) => f.endsWith(".json"))).toHaveLength(2)
  })

  it("hits a warm cache without running the engines, with byte-identical reports", async () => {
    const warm = await run({ dir })
    expect(warm.hits).toEqual([true, true])
    expect(warm.reports).toEqual(reference)
  })

  it("never touches a cache when disabled", async () => {
    const dir = join(temp("unused"), "cache")
    // The Figma pair is the cheaper engine; any prepared pair would read and write a cache if enabled.
    const p = parityProvider(root, { cache: false })
    await p.prepare([p.pairs[1]!])
    expect(existsSync(dir)).toBe(false)
  })

  it("fails closed for unprepared pairs", async () => {
    const p = parityProvider(root)
    expect(() => p.evaluate(p.pairs[0]!.component, p.pairs[0]!.binding)).toThrow(/not prepared/)
  })
})

describe("parity evidence cache: invalidation (token-set granularity)", () => {
  const changed = (before: Record<"code" | "figma", Manifest>, after: Record<"code" | "figma", Manifest>) => ({ code: keyOf(before.code) !== keyOf(after.code), figma: keyOf(before.figma) !== keyOf(after.figma) })
  const after = (edit: (m: { spec: string; repo: string }) => void) => {
    const m = mirror()
    const before = parityManifests(m.spec)
    edit(m)
    return changed(before, parityManifests(m.spec))
  }
  const sets = readdirSync(join(root, "contracts/tokens")).sort().map((f) => ({ file: f, doc: JSON.parse(readFileSync(join(root, "contracts/tokens", f), "utf8")) }))
  const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
  const closure = tokenSetClosure(json("contracts/components/button.json"), json("contracts/configurations/shadgentic.json"), sets.map((s) => s.doc))!
  const bumpFirstToken = (path: string) => editJson(path, (d) => (d.tokens[0].description = `${d.tokens[0].description ?? ""} changed`))

  it("keeps the code closure strictly smaller than every token set", () => {
    expect(closure.length).toBeGreaterThan(1)
    expect(closure.length).toBeLessThan(sets.length)
  })

  it("invalidates code evidence for a change in any token set of the closure, including transitive ones", () => {
    for (const s of sets.filter((x) => closure.includes(x.doc.id))) {
      expect(after((m) => bumpFirstToken(join(m.spec, "contracts/tokens", s.file))), s.doc.id).toEqual({ code: true, figma: true })
    }
  })

  it("keeps code evidence for independent token sets (Figma depends on every set)", () => {
    const independent = sets.filter((x) => !closure.includes(x.doc.id))
    expect(independent.length).toBeGreaterThan(0)
    for (const s of independent) expect(after((m) => bumpFirstToken(join(m.spec, "contracts/tokens", s.file))), s.doc.id).toEqual({ code: false, figma: true })
  })

  it("falls back to every token set when dependency information is incomplete", () => {
    const independent = sets.find((x) => !closure.includes(x.doc.id))!
    const m = mirror()
    editJson(join(m.spec, "contracts/components/button.json"), (d) => d.tokenBindings.push({ part: "part.root", property: "opacity", priority: 0, token: "sg.token.unknown.dependency" }))
    expect(parityManifests(m.spec).code.tokenSets).toMatchObject({ granularity: "all-token-sets" })
    const before = parityManifests(m.spec)
    bumpFirstToken(join(m.spec, "contracts/tokens", independent.file))
    expect(changed(before, parityManifests(m.spec)).code).toBe(true)
  })

  it.each([
    ["component contract", (m: { spec: string }) => editJson(join(m.spec, "contracts/components/button.json"), (d) => (d.tokenBindings[0].priority += 1)), { code: true, figma: true }],
    ["component exclusion", (m: { spec: string }) => editJson(join(m.spec, "contracts/components/button.json"), (d) => (d.exclusions[0].evidence.verification = "unverified")), { code: true, figma: true }],
    ["configuration", (m: { spec: string }) => editJson(join(m.spec, "contracts/configurations/shadgentic.json"), (d) => (d.axes[0].title += " changed")), { code: true, figma: true }],
    ["code binding", (m: { spec: string }) => editJson(join(m.spec, "bindings/code/website.json"), (d) => (d.tokens[0].transform.params.name += "-x")), { code: true, figma: false }],
    ["Figma binding deviation", (m: { spec: string }) => editJson(join(m.spec, "bindings/figma/shadgentic-library.json"), (d) => (d.components[0].deviations[0].status = "proposed")), { code: false, figma: true }],
    ["upstream source", (m: { repo: string }) => appendFileSync(join(m.repo, "apps/website/src/components/ui/button.tsx"), "\n"), { code: true, figma: false }],
    ["implementation CSS", (m: { repo: string }) => appendFileSync(join(m.repo, "apps/website/src/app/globals.css"), "\n"), { code: true, figma: false }],
    ["Figma variables snapshot", (m: { spec: string }) => appendFileSync(join(m.spec, "evidence/figma/variables.snapshot.json"), "\n"), { code: false, figma: true }],
    ["Figma component snapshot", (m: { spec: string }) => appendFileSync(join(m.spec, "evidence/figma/components/button.snapshot.json"), "\n"), { code: false, figma: true }],
    ["engine source", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/tokens/src/compare.ts"), "\n"), { code: true, figma: true }],
    ["shared parity core", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity/code-parity.ts"), "\n"), { code: true, figma: true }],
    ["shared enumeration", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity/enumeration.ts"), "\n"), { code: true, figma: true }],
    ["shared Figma parity core", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity/figma/figma-parity.ts"), "\n"), { code: true, figma: true }],
    ["Figma observation decoding", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity/figma/observations.ts"), "\n"), { code: true, figma: true }],
    ["Figma snapshot normalization", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity/figma/normalize.ts"), "\n"), { code: true, figma: true }],
    ["Figma adapter", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/figma-button.ts"), "\n"), { code: true, figma: true }],
    ["evidence registry", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/evidence/registry.ts"), "\n"), { code: true, figma: true }],
    ["registered evidence adapters", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/specification/src/parity-evidence.ts"), "\n"), { code: true, figma: true }],
    ["validation condition engine", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/validation/src/conditions.ts"), "\n"), { code: true, figma: true }],
    ["contract schema", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/contracts/schemas/binding-figma.schema.json"), "\n"), { code: true, figma: true }],
    ["Figma anatomy mapping", (m: { spec: string }) => editJson(join(m.spec, "bindings/figma/shadgentic-library.json"), (d) => (d.components[0].anatomy[0].representations[0].path = ["renamed"])), { code: false, figma: true }],
    ["transformation vocabulary", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/contracts/vocabularies/transforms.json"), "\n"), { code: true, figma: true }],
    ["style property vocabulary", (m: { repo: string }) => appendFileSync(join(m.repo, "packages/contracts/vocabularies/style-properties.json"), "\n"), { code: true, figma: true }],
    ["authorization only (status, license, provenance)", (m: { spec: string }) => {
      for (const p of ["contracts/components/button.json", "bindings/code/website.json", "bindings/figma/shadgentic-library.json", "contracts/configurations/shadgentic.json"]) {
        editJson(join(m.spec, p), (d) => {
          d.status = "published"
          d.license = { spdx: "MIT" }
          d.provenance = { class: "original" }
        })
      }
    }, { code: false, figma: false }],
  ] as const)("%s", (_name, edit, expected) => {
    expect(after(edit as never)).toEqual(expected)
  })

  it("rejects cached Figma reports of an earlier report format", () => {
    expect(isFigmaParity({ reportVersion: 1, scope: "s", categories: {}, snapshot: {}, coverage: {}, value: {}, dependency: {}, anatomy: {}, issues: [] })).toBe(false)
    expect(parityManifests(root).figma.report).toEqual({ reportVersion: 2, scopeVersion: 1 })
  })

  it("keys on exact runtime, toolchain and tolerances", () => {
    const { code } = parityManifests(root)
    expect(code.runtime).toEqual({ node: process.version, v8: process.versions.v8 })
    const tools = toolchainVersions(join(repo, "apps/website"))
    expect(Object.keys(tools).some((k) => k.startsWith("tailwindcss@"))).toBe(true)
    expect(Object.keys(tools).some((k) => k.startsWith("class-variance-authority@"))).toBe(true)
    expect(Object.values(tools)).not.toContain("unresolved")
    expect(code.toolchain).toEqual(tools)
    const platform = platformVersions(join(repo, "apps/website"))
    expect(platform["@base-ui/react@1.9.0"]).toBe("1.9.0")
    expect(Object.values(platform)).not.toContain("unresolved")
    expect(code.platform).toEqual(platform)
    for (const change of [{ runtime: { node: "v0.0.0", v8: "0" } }, { toolchain: { ...tools, "tailwindcss@0.0.0": "0.0.0" } }, { platform: { ...platform, "@base-ui/react@1.6.0": "1.6.0" } }, { tolerances: {} }]) expect(keyOf({ ...code, ...change })).not.toBe(keyOf(code))
  })
})

describe("parity evidence cache: every registered component except Button", () => {
  // Button's pairs have their own reference, cold and warm passes ("parity evidence cache:
  // execution" above); every other registered pair is covered here, so new registrations join
  // automatically. Each pass keeps one fresh provider (and the cold pass an empty cache directory)
  // and prepares its pairs component by component in sequential tests, so no single test's cost
  // grows with the number of registered components.
  const expected = EVIDENCE_REGISTRY.adapters.filter((a) => a.component !== "sg.component.button").map((a) => `${a.component} ${a.binding}`)
  const components = [...new Set(EVIDENCE_REGISTRY.adapters.map((a) => a.component).filter((c) => c !== "sg.component.button"))]
  const dir = temp("components")
  created.push(dir)
  const pass = (cache: { dir: string } | false) => {
    let provider: ReturnType<typeof parityProvider> | undefined
    const timings: ParityTimings[] = []
    const covered: string[] = []
    return {
      covered,
      async run(component: string) {
        const p = (provider ??= parityProvider(root, { cache, timings }))
        const pairs = p.pairs.filter((x) => x.component === component)
        const from = timings.length
        await p.prepare(pairs)
        covered.push(...pairs.map((x) => `${x.component} ${x.binding}`))
        return { pairs, hits: timings.slice(from).map((t) => t.hit), reports: pairs.map((x) => JSON.stringify(p.evaluate(x.component, x.binding))) }
      },
    }
  }
  // Identity: every expected pair exactly once, nothing else.
  const coversExactly = (covered: string[]) => {
    expect(new Set(covered).size).toBe(covered.length)
    expect([...covered].sort()).toEqual([...expected].sort())
  }
  const reference = new Map<string, string>()
  const uncached = pass(false)
  const cold = pass({ dir })
  const warm = pass({ dir })

  it("derives a non-empty, duplicate-free set of pairs from the registry", () => {
    expect(components.length).toBeGreaterThan(0)
    expect(new Set(expected).size).toBe(expected.length)
    expect(expected.every((k) => components.includes(k.split(" ")[0]!))).toBe(true)
  })

  it.each(components)("computes the uncached reference reports of %s", async (component) => {
    const r = await uncached.run(component)
    expect(r.pairs.length).toBeGreaterThan(0)
    expect(r.hits).toHaveLength(r.pairs.length)
    r.pairs.forEach((x, i) => reference.set(`${x.component} ${x.binding}`, r.reports[i]!))
  })

  it("computed a reference report for exactly every registered non-Button pair", () => {
    coversExactly(uncached.covered)
    expect([...reference.keys()].sort()).toEqual([...expected].sort())
  })

  it.each(components)("misses a cold cache for %s, with byte-identical reports", async (component) => {
    const r = await cold.run(component)
    expect(r.hits).toHaveLength(r.pairs.length)
    expect(r.hits.every((h) => !h)).toBe(true)
    r.pairs.forEach((x, i) => {
      const k = `${x.component} ${x.binding}`
      // A missing reference (its test failed) fails here instead of comparing against nothing.
      expect(reference.has(k), k).toBe(true)
      expect(r.reports[i], k).toBe(reference.get(k))
    })
  })

  it("missed the cold cache for exactly every registered non-Button pair", () => coversExactly(cold.covered))

  it.each(components)("reuses entries for %s with byte-identical reports", async (component) => {
    const r = await warm.run(component)
    expect(r.hits).toHaveLength(r.pairs.length)
    expect(r.hits.every((h) => h)).toBe(true)
    r.pairs.forEach((x, i) => {
      const k = `${x.component} ${x.binding}`
      expect(reference.has(k), k).toBe(true)
      expect(r.reports[i], k).toBe(reference.get(k))
    })
  })

  it("reused entries for exactly every registered non-Button pair", () => coversExactly(warm.covered))
})

describe("parity evidence cache: integrity", () => {
  const manifest = { kind: "test", n: 1 }
  const payload = { reportVersion: 1, scope: "s", assumptions: [], coverage: {}, value: { a: 1 }, dependency: {}, unsupportedSelectors: [], unrepresentedClasses: [], deferred: [], issues: [] }
  const setup = () => {
    const dir = temp("integrity")
    created.push(dir)
    const c = evidenceCache(dir)
    c.set(manifest, payload)
    return { c, file: join(dir, `${keyOf(manifest)}.json`), dir }
  }
  const tamper = (file: string, change: (e: Record<string, any>) => void) => {
    const e = JSON.parse(readFileSync(file, "utf8"))
    change(e)
    writeFileSync(file, JSON.stringify(e))
  }

  it("reuses a valid entry", () => {
    expect(setup().c.get(manifest, isCodeParityCore)).toEqual({ hit: true, payload })
  })

  it.each([
    ["corrupt", (f: string) => writeFileSync(f, readFileSync(f, "utf8").slice(0, 40))],
    ["digest", (f: string) => tamper(f, (e) => (e.payload = e.payload.replace('"a":1', '"a":2')))],
    ["manifest", (f: string) => tamper(f, (e) => (e.manifest.n = 2))],
    ["format", (f: string) => tamper(f, (e) => (e.cacheFormat = CACHE_FORMAT + 1))],
    ["key", (f: string) => tamper(f, (e) => (e.key = "0".repeat(64)))],
    ["schema", (f: string) => tamper(f, (e) => {
      e.payload = JSON.stringify({ reportVersion: 2 })
      e.payloadDigest = sha256(e.payload)
    })],
  ] as const)("rejects a %s entry", (reason, damage) => {
    const { c, file } = setup()
    damage(file)
    expect(c.get(manifest, isCodeParityCore)).toEqual({ hit: false, reason })
    c.set(manifest, payload)
    expect(c.get(manifest, isCodeParityCore).hit).toBe(true)
  })

  it("ignores interrupted writes and removes stale temporary files", () => {
    const { c, dir } = setup()
    const leftover = join(dir, `.${keyOf({ other: 1 })}.123.abc.tmp`)
    writeFileSync(leftover, "{ partial")
    expect(c.get({ other: 1 }, isCodeParityCore)).toEqual({ hit: false, reason: "absent" })
    const old = new Date(Date.now() - 60 * 60 * 1000)
    utimesSync(leftover, old, old)
    c.set({ another: 1 }, payload)
    expect(existsSync(leftover)).toBe(false)
  })

  const sizes = (dir: string) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => statSync(join(dir, f)).size)
  const fill = (dir: string, budgetBytes: number, n: number) => {
    const c = evidenceCache(dir, { budgetBytes })
    for (let i = 0; i < n; i++) {
      c.set({ i }, payload)
      const d = new Date(Date.now() - (n - i) * 1000)
      utimesSync(join(dir, `${keyOf({ i })}.json`), d, d)
    }
    return c
  }

  it("bounds storage by a byte budget, keeping the most recently used entries", () => {
    const dir = temp("retention")
    created.push(dir)
    const entry = (() => {
      const probe = temp("probe")
      created.push(probe)
      evidenceCache(probe).set({ i: 0 }, payload)
      return sizes(probe)[0]!
    })()
    // Room for exactly four entries of this size.
    const c = fill(dir, entry * 4, 4)
    c.get({ i: 0 }, isCodeParityCore) // the oldest, now most recently used
    for (let i = 0; i < 2; i++) c.set({ x: i }, payload)
    const left = readdirSync(dir).filter((f) => f.endsWith(".json"))
    expect(left.sort()).toEqual([{ i: 0 }, { i: 3 }, { x: 0 }, { x: 1 }].map((m) => `${keyOf(m)}.json`).sort())
    expect(sizes(dir).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(entry * 4)
  })

  it("keeps the entry just written even alone over budget, and rejects invalid budgets", () => {
    const dir = temp("tiny")
    created.push(dir)
    const c = fill(dir, 1, 3)
    expect(readdirSync(dir).filter((f) => f.endsWith(".json"))).toEqual([`${keyOf({ i: 2 })}.json`])
    expect(c.get({ i: 2 }, isCodeParityCore).hit).toBe(true)
    for (const budgetBytes of [-1, 1.5, Number.NaN]) expect(() => evidenceCache(dir, { budgetBytes })).toThrow(/Invalid evidence cache budget/)
    expect(DEFAULT_BUDGET_BYTES).toBe(64 * 1024 * 1024)
  })

  it("never changes a result through eviction: an evicted entry is a miss, then the same payload again", () => {
    const dir = temp("evict")
    created.push(dir)
    const c = fill(dir, 1, 2)
    expect(c.get({ i: 0 }, isCodeParityCore)).toEqual({ hit: false, reason: "absent" })
    c.set({ i: 0 }, payload)
    expect(c.get({ i: 0 }, isCodeParityCore)).toEqual({ hit: true, payload })
  })

  it("stays readable under concurrent writers, readers and eviction", () => {
    const dir = temp("concurrent")
    created.push(dir)
    mkdirSync(dir, { recursive: true })
    const module = join(root, "src/evidence-cache.ts")
    const script = `
      import { evidenceCache } from ${JSON.stringify(module)}
      const c = evidenceCache(${JSON.stringify(dir)})
      // A budget of about three entries: every process evicts the others' entries while they read.
      const small = evidenceCache(${JSON.stringify(dir)}, { budgetBytes: 3 * 700 })
      const payload = ${JSON.stringify(payload)}
      const bad = []
      for (let i = 0; i < 40; i++) {
        c.set({ shared: true }, payload)
        const r = c.get({ shared: true }, (p) => typeof p === "object")
        if (!r.hit && r.reason !== "absent") bad.push(r.reason)
        small.set({ pid: process.pid, i }, payload)
        const e = small.get({ pid: process.pid, i: i - 1 }, (p) => typeof p === "object")
        if (!e.hit && e.reason !== "absent") bad.push(e.reason)
        if (e.hit && JSON.stringify(e.payload) !== JSON.stringify(payload)) bad.push("different payload")
      }
      process.stdout.write(JSON.stringify(bad))`
    const runs = Array.from({ length: 6 }, () => spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" }))
    for (const r of runs) {
      expect(r.status, r.stderr).toBe(0)
      expect(JSON.parse(r.stdout)).toEqual([])
    }
    expect(evidenceCache(dir).get({ shared: true }, isCodeParityCore)).toEqual({ hit: true, payload })
    expect(readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toEqual([])
  })
})
