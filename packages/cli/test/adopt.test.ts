// shadgentic adopt: a team's changes to shadcn/ui components survive the move onto Shadgentic's.

import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readSpecification } from "@shadgentic/sync"
import { beforeAll, describe, expect, it } from "vitest"
import { adoptData } from "../scripts/adopt-data.ts"
import { adopt, classResolver, init, makeTemplate, mergeComponent, type AdoptData } from "../src/index.ts"

const reference = new URL("../../specification", import.meta.url).pathname
const spec = readSpecification(reference)
const r = classResolver(spec.codeBinding, spec.documents)
let data: AdoptData
let base: AdoptData["styles"][string]
let radix: AdoptData["styles"][string]
beforeAll(async () => {
  data = await adoptData()
  base = data.styles["base-nova"]!
  radix = data.styles["radix-nova"]!
})

describe("merging one component", () => {
  it("replaces a component nobody changed", () => {
    const b = base.button!
    expect(mergeComponent("button", b.upstream!, b.shadgentic, b.upstream!, r)).toMatchObject({ status: "replaced", content: b.shadgentic })
  })

  it("turns a swapped value class into a token proposal and keeps the team's other changes", () => {
    const b = base.button!
    const yours = `${b.upstream!.replace('"h-8 gap-1.5 px-2.5', '"h-10 gap-1.5 px-2.5').replace('default: "bg-primary text-primary-foreground', 'default: "bg-secondary text-primary-foreground')}\nexport const brand = true\n`
    const m = mergeComponent("button", b.upstream!, b.shadgentic, yours, r)
    expect(m.status).toBe("merged")
    expect(m.content).toContain("h-button-height-default")
    expect(m.content).toContain("export const brand = true")
    expect(m.proposals).toEqual([
      { component: "button", token: "sg.token.component.button.default.bg", to: "sg.token.semantic.secondary", because: "bg-primary → bg-secondary" },
      { component: "button", token: "sg.token.component.button.height.default", to: "sg.token.base.spacing.10", because: "h-8 → h-10" },
    ])
  })

  it("leaves a change it can't map as a marked conflict, never overwritten", () => {
    const b = base.button!
    const yours = b.upstream!.replace('"h-8 gap-1.5 px-2.5', '"h-8 gap-1.5 px-2.5 tracking-wide')
    const m = mergeComponent("button", b.upstream!, b.shadgentic, yours, r)
    expect(m.status).toBe("conflicts")
    expect(m.content).toContain("<<<<<<< shadgentic")
    expect(m.content).toContain("tracking-wide")
  })
})

describe("adopting a project", { timeout: 60_000 }, () => {
  it("merges the project's components, adds what they need and writes one reviewable change", () => {
    const template = mkdtempSync(join(tmpdir(), "sg-template-"))
    makeTemplate(reference, template)
    const app = mkdtempSync(join(tmpdir(), "sg-app-"))
    writeFileSync(join(app, "package.json"), '{"name":"app"}\n')
    writeFileSync(join(app, "tsconfig.json"), '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } // shadcn default\n}\n')
    writeFileSync(join(app, "components.json"), JSON.stringify({ style: "base-nova", aliases: { ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" } }))
    mkdirSync(join(app, "src/components/ui"), { recursive: true })
    writeFileSync(join(app, "src/components/ui/button.tsx"), base.button!.upstream!.replace('"h-8 gap-1.5 px-2.5', '"h-10 gap-1.5 px-2.5'))
    writeFileSync(join(app, "src/components/ui/badge.tsx"), base.badge!.upstream!)
    init({ template, target: app, name: "app", cliVersion: "0.1.0" })
    for (const args of [["init", "-q"], ["add", "-A"], ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "app"]]) execFileSync("git", args, { cwd: app })

    const out = adopt(app, data, { write: true, all: false })
    expect(out.components.map((c) => [c.name, c.status])).toEqual([["badge", "replaced"], ["button", "merged"]])
    expect(out.shared).toEqual(["cn"])
    expect(out.proposals).toEqual([expect.objectContaining({ token: "sg.token.component.button.height.default", to: "sg.token.base.spacing.10" })])
    expect(readFileSync(join(app, "src/components/ui/button.tsx"), "utf8")).toBe(base.button!.shadgentic)
    expect(readFileSync(join(app, "src/lib/cn.ts"), "utf8")).toContain("createCn")
    expect(() => adopt(app, data, { write: true, all: false })).toThrow(/clean working tree/)
  })

  it("adopts a Radix project onto Shadgentic's Radix components, keeping Radix", () => {
    const template = mkdtempSync(join(tmpdir(), "sg-template-"))
    makeTemplate(reference, template)
    const app = mkdtempSync(join(tmpdir(), "sg-app-"))
    writeFileSync(join(app, "package.json"), '{"name":"app"}\n')
    writeFileSync(join(app, "components.json"), JSON.stringify({ style: "radix-nova", aliases: { ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" } }))
    mkdirSync(join(app, "src/components/ui"), { recursive: true })
    writeFileSync(join(app, "src/components/ui/button.tsx"), radix.button!.upstream!.replace('"h-8 gap-1.5 px-2.5', '"h-10 gap-1.5 px-2.5'))
    init({ template, target: app, name: "app", cliVersion: "0.1.0" })
    const out = adopt(app, data, { write: false, all: false })
    expect(out.components.map((c) => [c.name, c.status])).toEqual([["button", "merged"]])
    expect(out.components[0]!.content).toBe(radix.button!.shadgentic)
    expect(out.components[0]!.content).toContain('from "radix-ui"')
    expect(out.dependencies).toEqual(expect.arrayContaining([expect.stringMatching(/^radix-ui@/)]))
    expect(out.proposals).toEqual([expect.objectContaining({ token: "sg.token.component.button.height.default", to: "sg.token.base.spacing.10" })])
  })

  it("names the styles it supports for any other", () => {
    const app = mkdtempSync(join(tmpdir(), "sg-app-"))
    writeFileSync(join(app, "components.json"), JSON.stringify({ style: "new-york" }))
    expect(() => adopt(app, data, { write: false, all: false })).toThrow(/adopt supports "base-nova" and "radix-nova"/)
  })
})
