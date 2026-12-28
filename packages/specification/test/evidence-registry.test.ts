import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { evidenceRegistry, registryProvider, type EvidenceAdapter } from "../src/evidence/registry.ts"
import { EVIDENCE_REGISTRY } from "../src/parity-evidence.ts"
import { removeLater } from "./support/mirror.ts"

const repo = fileURLToPath(new URL("../../..", import.meta.url))
const created: string[] = []
afterAll(() => {
  removeLater(created)
})
const temp = (name: string) => {
  const d = mkdtempSync(join(tmpdir(), `sg-${name}-`))
  created.push(d)
  return d
}

/**
 * A synthetic repository: the real engine packages (linked, read-only) and the real configuration
 * and token sets, plus synthetic contracts and bindings that are not Shadgentic data.
 */
function syntheticRepo() {
  const r = temp("registry")
  for (const p of ["tokens", "upstream", "contracts", "validation"]) {
    mkdirSync(join(r, "packages"), { recursive: true })
    symlinkSync(join(repo, "packages", p), join(r, "packages", p))
  }
  const spec = join(r, "packages/specification")
  mkdirSync(spec, { recursive: true })
  symlinkSync(join(repo, "packages/specification/src"), join(spec, "src"))
  for (const p of ["contracts/configurations", "contracts/tokens"]) cpSync(join(repo, "packages/specification", p), join(spec, p), { recursive: true })
  const write = (p: string, doc: unknown) => {
    mkdirSync(join(spec, p, ".."), { recursive: true })
    writeFileSync(join(spec, p), typeof doc === "string" ? doc : JSON.stringify(doc))
  }
  write("contracts/components/chip.json", { kind: "component", id: "sg.component.chip", status: "draft", parts: [{ id: "part.root" }, { id: "part.label" }] })
  write("contracts/components/badge.json", { kind: "component", id: "sg.component.badge", status: "draft", parts: [{ id: "part.root" }] })
  write("bindings/code/react.json", { kind: "binding.code", id: "sg.binding.code.synthetic-react", components: [{ use: { contract: "sg.component.chip" } }, { use: { contract: "sg.component.badge" } }] })
  write("bindings/figma/library.json", { kind: "binding.figma", id: "sg.binding.figma.synthetic-library", components: [{ use: { contract: "sg.component.badge" } }] })
  write("chip-source.txt", "v1")
  return { spec, write }
}

/** A synthetic adapter that counts key and engine calls. */
function adapter(over: Partial<EvidenceAdapter> & Pick<EvidenceAdapter, "component" | "binding" | "platform" | "files" | "kind">) {
  const calls = { key: 0, evaluate: 0, live: 0 }
  const a: EvidenceAdapter = {
    key: (ctx) => (calls.key++, { tokenSets: ctx.tokenSetsKey(over.files.component, "token-set-closure"), source: ctx.file("packages/specification/chip-source.txt") }),
    isPayload: (x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as { observed?: unknown }).observed === "string",
    evaluate: (ctx) => (calls.evaluate++, { observed: readFileSync(join(ctx.root, "chip-source.txt"), "utf8"), kind: over.kind }),
    live: () => (calls.live++, { live: calls.live }),
    ...over,
  }
  return { a, calls }
}
const chipCode = () => adapter({ component: "sg.component.chip", binding: "sg.binding.code.synthetic-react", platform: "code", files: { component: "contracts/components/chip.json", binding: "bindings/code/react.json" }, kind: "chip-code" })
const badgeFigma = () => adapter({ component: "sg.component.badge", binding: "sg.binding.figma.synthetic-library", platform: "figma", files: { component: "contracts/components/badge.json", binding: "bindings/figma/library.json" }, kind: "badge-figma" })
const CHIP_CODE = { component: "sg.component.chip", binding: "sg.binding.code.synthetic-react" }
const CHIP_FIGMA = { component: "sg.component.chip", binding: "sg.binding.figma.synthetic-library" }
const BADGE_FIGMA = { component: "sg.component.badge", binding: "sg.binding.figma.synthetic-library" }

describe("evidence registry: registrations", () => {
  it("registers React and Figma adapters for every onboarded component", () => {
    expect(EVIDENCE_REGISTRY.adapters.map((a) => [a.component, a.binding, a.platform, a.kind])).toEqual(
      ["button", "separator", "label", "badge", "kbd", "skeleton", "spinner", "alert", "card", "avatar", "aspect-ratio", "empty", "item", "input", "textarea", "checkbox", "switch", "radio-group", "slider", "progress", "toggle", "toggle-group", "field", "input-group", "button-group", "native-select", "input-otp", "collapsible", "accordion", "tabs", "breadcrumb", "pagination", "table", "scroll-area", "calendar", "resizable", "carousel", "tooltip", "popover", "hover-card", "dialog", "alert-dialog", "sheet", "drawer", "dropdown-menu", "context-menu", "menubar", "select", "combobox", "command", "navigation-menu", "toast", "sonner", "message", "bubble", "marker", "attachment", "trace", "code-block", "questionnaire", "message-scroller", "chart", "sidebar"].flatMap((n) => [
        [`sg.component.${n}`, "sg.binding.code.website", "code", `${n}-code-parity-core`],
        // Sonner has no Figma representation (DSC-001): code evidence only.
        ...(n === "sonner" ? [] : [[`sg.component.${n}`, "sg.binding.figma.shadgentic-library", "figma", `${n}-figma-parity`]]),
      ]),
    )
  })

  it("rejects conflicting registrations, duplicate kinds and malformed identities", () => {
    const one = chipCode().a
    expect(() => evidenceRegistry([one, { ...one, kind: "other" }])).toThrow(/conflicting registrations for sg\.component\.chip and sg\.binding\.code\.synthetic-react/)
    expect(() => evidenceRegistry([one, { ...badgeFigma().a, kind: "chip-code" }])).toThrow(/duplicate evidence kind "chip-code"/)
    expect(() => evidenceRegistry([{ ...one, component: "chip" }])).toThrow(/invalid component identity "chip"/)
    expect(() => evidenceRegistry([{ ...one, binding: "sg.binding.figma.synthetic-library" }])).toThrow(/invalid code binding identity/)
  })
})

describe("evidence registry: provider", () => {
  it("reads nothing on construction and never yields evidence for unregistered pairs", async () => {
    const chip = chipCode()
    const p = registryProvider(join(tmpdir(), "sg-does-not-exist"), evidenceRegistry([chip.a]))
    expect(p.supports(CHIP_CODE.component, CHIP_CODE.binding)).toBe(true)
    for (const [c, b] of [["sg.component.unknown", CHIP_CODE.binding], [CHIP_CODE.component, "sg.binding.code.unknown"], [CHIP_FIGMA.component, CHIP_FIGMA.binding]]) {
      expect(p.supports(c!, b!)).toBe(false)
      expect(() => p.evaluate(c!, b!)).toThrow(/No parity engine/)
    }
    await p.prepare([CHIP_FIGMA, { component: "sg.component.unknown", binding: "sg.binding.code.unknown" }])
    expect(chip.calls).toEqual({ key: 0, evaluate: 0, live: 0 })
    expect(() => p.evaluate(CHIP_CODE.component, CHIP_CODE.binding)).toThrow(/not prepared/)
  })

  it("keeps platform capabilities independent: a component can have code evidence and no Figma evidence", async () => {
    const { spec } = syntheticRepo()
    const chip = chipCode()
    const badge = badgeFigma()
    const p = registryProvider(spec, evidenceRegistry([chip.a, badge.a]))
    await p.prepare([CHIP_CODE, CHIP_FIGMA])
    expect(p.evaluate(CHIP_CODE.component, CHIP_CODE.binding)).toMatchObject({ observed: "v1", kind: "chip-code" })
    expect(() => p.evaluate(CHIP_FIGMA.component, CHIP_FIGMA.binding)).toThrow(/No parity engine/)
    // Only requested pairs are prepared.
    expect(badge.calls).toEqual({ key: 0, evaluate: 0, live: 0 })
    expect(() => p.evaluate(BADGE_FIGMA.component, BADGE_FIGMA.binding)).toThrow(/not prepared/)
  })

  it.each([false, true])("fails on files that do not define the registered identities (cached: %s)", async (cached) => {
    const { spec, write } = syntheticRepo()
    const cache = cached ? { dir: temp("cache") } : false
    const wrongFile = chipCode().a
    await expect(registryProvider(spec, evidenceRegistry([{ ...wrongFile, files: { ...wrongFile.files, component: "contracts/components/badge.json" } }]), { cache }).prepare([CHIP_CODE])).rejects.toThrow(/defines "sg\.component\.badge", not sg\.component\.chip/)
    write("bindings/code/react.json", { kind: "binding.code", id: "sg.binding.code.synthetic-react", components: [] })
    await expect(registryProvider(spec, evidenceRegistry([chipCode().a]), { cache }).prepare([CHIP_CODE])).rejects.toThrow(/does not map sg\.component\.chip/)
    write("bindings/code/react.json", { kind: "binding.figma", id: "sg.binding.code.synthetic-react", components: [{ use: { contract: "sg.component.chip" } }] })
    await expect(registryProvider(spec, evidenceRegistry([chipCode().a]), { cache }).prepare([CHIP_CODE])).rejects.toThrow(/not a code binding/)
  })
})

describe("evidence registry: cache", () => {
  const run = async (spec: string, a: EvidenceAdapter, dir: string | false) => {
    const timings: { hit: boolean }[] = []
    const p = registryProvider(spec, evidenceRegistry([a]), { cache: dir ? { dir } : false, timings: timings as never })
    await p.prepare([{ component: a.component, binding: a.binding }])
    return { report: JSON.stringify(p.evaluate(a.component, a.binding)), hit: timings[0]!.hit }
  }

  it("reuses entries, matches the uncached path, and recomputes live fields without caching them", async () => {
    const { spec } = syntheticRepo()
    const dir = temp("cache")
    const chip = chipCode()
    const uncached = await run(spec, chip.a, false)
    const cold = await run(spec, chip.a, dir)
    const warm = await run(spec, chip.a, dir)
    expect([cold.hit, warm.hit]).toEqual([false, true])
    expect(chip.calls.evaluate).toBe(2)
    // Live fields differ per run by construction; the cached payload is identical.
    const strip = (r: string) => JSON.stringify({ ...JSON.parse(r), live: 0 })
    expect(strip(warm.report)).toBe(strip(uncached.report))
    const [entry] = readdirSync(dir).filter((f) => f.endsWith(".json"))
    expect(JSON.parse(JSON.parse(readFileSync(join(dir, entry!), "utf8")).payload)).toEqual({ observed: "v1", kind: "chip-code" })
  })

  it("invalidates on adapter inputs, registered documents and the registration itself", async () => {
    const { spec, write } = syntheticRepo()
    const dir = temp("cache")
    const chip = chipCode()
    expect((await run(spec, chip.a, dir)).hit).toBe(false)
    expect((await run(spec, chip.a, dir)).hit).toBe(true)
    // An input the adapter keys on.
    write("chip-source.txt", "v2")
    const changed = await run(spec, chip.a, dir)
    expect([changed.hit, JSON.parse(changed.report).observed]).toEqual([false, "v2"])
    // The registered component contract (technical content; governance fields are excluded).
    write("contracts/components/chip.json", { kind: "component", id: "sg.component.chip", status: "published", parts: [{ id: "part.root" }, { id: "part.label" }] })
    expect((await run(spec, chip.a, dir)).hit).toBe(true)
    write("contracts/components/chip.json", { kind: "component", id: "sg.component.chip", status: "draft", parts: [{ id: "part.root" }] })
    expect((await run(spec, chip.a, dir)).hit).toBe(false)
    // The registered binding.
    write("bindings/code/react.json", { kind: "binding.code", id: "sg.binding.code.synthetic-react", components: [{ use: { contract: "sg.component.chip" } }] })
    expect((await run(spec, chip.a, dir)).hit).toBe(false)
    // The registration: another kind never reuses this kind's entry.
    expect((await run(spec, { ...chip.a, kind: "chip-code-v2" }, dir)).hit).toBe(false)
    expect((await run(spec, chip.a, dir)).hit).toBe(true)
  })
})
