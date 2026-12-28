// shadgentic propose: a team's class changes to Shadgentic's components become token changes, with a
// reason, ready for Studio; anything else is listed, never sent.

import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readSpecification } from "@shadgentic/sync"
import { beforeAll, describe, expect, it } from "vitest"
import { adoptData } from "../scripts/adopt-data.ts"
import { classResolver, init, makeTemplate, type AdoptData } from "../src/index.ts"
import { changesOf, componentChanges, proposalFor, restore, studioFor } from "../src/propose.ts"

const reference = new URL("../../specification", import.meta.url).pathname
const spec = readSpecification(reference)
const r = classResolver(spec.codeBinding, spec.documents)
let data: AdoptData
beforeAll(async () => {
  data = await adoptData()
})

describe("one component", () => {
  it("turns token classes swapped for value classes into token changes", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const yours = theirs.replace("rounded-button-radius border-button-border-width", "rounded-lg border-button-border-width").replace("bg-button-default-bg text-button-default-fg", "bg-secondary text-button-default-fg")
    const c = changesOf("button", theirs, yours, r)
    expect(c.unmapped).toEqual([])
    expect(c.proposals.map((p) => [p.token, p.to])).toEqual([
      ["sg.token.component.button.radius", "sg.token.radius.lg"],
      ["sg.token.component.button.default.bg", "sg.token.semantic.secondary"],
    ])
  })

  it("lists what isn't a token change instead of proposing it", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const yours = theirs.replace("rounded-button-radius border-button-border-width", "rounded-button-radius tracking-wide border-button-border-width")
    const c = changesOf("button", theirs, yours, r)
    expect(c.proposals).toEqual([])
    expect(c.unmapped).toHaveLength(1)
    expect(c.unmapped[0]!.line).toContain("tracking-wide")
  })

  it("proposes the swaps on a line that also changed something else, and lists the rest", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const yours = theirs.replace("rounded-button-radius border-button-border-width", "rounded-lg tracking-wide border-button-border-width")
    const c = changesOf("button", theirs, yours, r)
    expect(c.proposals.map((p) => [p.token, p.to])).toEqual([["sg.token.component.button.radius", "sg.token.radius.lg"]])
    expect(c.unmapped).toEqual([{ component: "button", line: "(nothing) → tracking-wide" }])
  })
})

describe("a project", { timeout: 120_000 }, () => {
  it("finds its components' token changes and builds one proposal with the reason", () => {
    const template = mkdtempSync(join(tmpdir(), "sg-template-"))
    makeTemplate(reference, template)
    const project = join(mkdtempSync(join(tmpdir(), "sg-propose-")), "app")
    init({ template, target: project, name: "app", cliVersion: "0.1.0" })
    writeFileSync(join(project, "components.json"), JSON.stringify({ style: "base-nova", aliases: { ui: "@/components/ui", utils: "@/lib/utils" } }))
    const git = (...a: string[]) => execFileSync("git", ["-C", project, ...a], { stdio: "pipe" })
    git("init", "-q")
    git("config", "user.name", "Ada")
    git("config", "user.email", "a@a")
    const ui = join(project, "src/components/ui")
    mkdirSync(ui, { recursive: true })
    // Card reads all its tokens (Button doesn't yet), so its radius can change from code.
    writeFileSync(join(ui, "card.tsx"), data.styles["base-nova"]!.card!.shadgentic.replace("overflow-hidden rounded-card-radius bg-card-bg", "overflow-hidden rounded-lg bg-card-bg"))
    git("add", ".")
    git("commit", "-qm", "init")

    const found = componentChanges(project, data)
    expect(found.proposals.map((p) => [p.component, p.token, p.to])).toEqual([["card", "sg.token.component.card.radius", "sg.token.radius.lg"]])
    const intent = { title: "Rounder cards", why: "Softer look for the new brand." }
    const r = proposalFor(project, found.proposals.map((p) => ({ token: p.token, alias: p.to })), intent)
    if (!r.ok) throw new Error(r.errors.join("; "))
    expect(r).toMatchObject({ ok: true, proposal: { origin: { kind: "code", author: "Ada" }, intent, changes: [{ token: "sg.token.component.card.radius" }] } })
    // Proposing doesn't touch the project's files.
    expect(readFileSync(join(ui, "card.tsx"), "utf8")).toContain("rounded-lg")

    // Restoring waits until the token follows the proposed value, then puts its class back.
    expect(restore(project, data)).toMatchObject({ restored: [], waiting: [{ token: "sg.token.component.card.radius" }] })
    const tokens = join(project, "design-system/contracts/tokens/style.json")
    const set = JSON.parse(readFileSync(tokens, "utf8")) as { tokens: { id: string; values: { value: { alias?: string } }[] }[] }
    for (const v of set.tokens.find((t) => t.id === "sg.token.component.card.radius")!.values) v.value = { alias: "sg.token.radius.lg" }
    writeFileSync(tokens, JSON.stringify(set))
    expect(restore(project, data)).toMatchObject({ restored: [{ token: "sg.token.component.card.radius" }], waiting: [] })
    expect(readFileSync(join(ui, "card.tsx"), "utf8")).toBe(data.styles["base-nova"]!.card!.shadgentic)
    expect(componentChanges(project, data).proposals).toEqual([])
  })

  it("sends hosted sign-ins to hosted Studio, others to Studio on this computer", () => {
    expect(studioFor("sgp_abc")).toBe("https://studio.shadgentic.com")
    expect(studioFor("localpairingtoken1234567890")).toBe("http://127.0.0.1:4317")
  })
})
