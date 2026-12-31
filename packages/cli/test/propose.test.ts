// shadgentic propose: a team's class changes to Shadgentic's components become token changes, with a
// reason, ready for Studio; anything else is listed, never sent.

import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { applyProposal, readSpecification, tokenSetsOf } from "@shadgentic/sync"
import { beforeAll, describe, expect, it } from "vitest"
import { adoptData } from "../scripts/adopt-data.ts"
import { classResolver, init, makeTemplate, type AdoptData } from "../src/index.ts"
import { changesOf, componentChanges, lineClasses, proposalFor, restore, studioFor, stylesheetChanges, variantOf } from "../src/propose.ts"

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
    expect(c.unmapped).toEqual([{ component: "button", line: "(nothing) → tracking-wide", why: expect.stringContaining("tracking-wide isn't a design system token") }])
  })

  it("turns Tailwind's own scale classes into token changes: rounded-full, a palette colour", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const yours = theirs.replace("rounded-button-radius border-button-border-width", "rounded-full border-button-border-width").replace("bg-button-default-bg text-button-default-fg", "bg-blue-600 text-button-default-fg")
    const c = changesOf("button", theirs, yours, r)
    expect(c.unmapped).toEqual([])
    expect(c.proposals.map((p) => [p.token, p.to])).toEqual([
      ["sg.token.component.button.radius", "sg.token.base.radius.full"],
      ["sg.token.component.button.default.bg", "sg.token.base.color.blue.600"],
    ])
  })

  it("says what to do when a token class is added to one variant instead of replacing the component's own", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const toDefault = changesOf("button", theirs, theirs.replace("bg-button-default-bg text-button-default-fg hover", "rounded-full bg-button-default-bg text-button-default-fg hover"), r)
    expect(toDefault.proposals).toEqual([])
    expect(toDefault.unmapped.map((u) => u.why)).toEqual(["rounded-full was added to the default variant only. Button has one radius token for every variant, so this can't become a token change. To change every button, replace rounded-button-radius in the base classes."])
    const beside = changesOf("button", theirs, theirs.replace("rounded-button-radius border-button-border-width", "rounded-button-radius rounded-full border-button-border-width"), r)
    expect(beside.unmapped.map((u) => u.why)).toEqual(["rounded-full was added next to rounded-button-radius, the component's own token class for the same thing, so there's no token to change. To change the token, replace rounded-button-radius with rounded-full."])
  })

  it("knows which cva variant a line sets", () => {
    const text = ['const v = cva(', '  "base rounded-button-radius",', "  {", "    variants: {", "      size: {", '        sm: "h-8",', '        "icon-xs":', '          "size-6",', "      },", "    },", "  }", ")"].join("\n")
    expect(variantOf(text, '        sm: "h-8",')).toEqual({ group: "size", name: "sm" })
    expect(variantOf(text, '          "size-6",')).toEqual({ group: "size", name: "icon-xs" })
    expect(variantOf(text, '  "base rounded-button-radius",')).toBeUndefined()
  })

  it("says why an arbitrary value can't become a token", () => {
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const c = changesOf("button", theirs, theirs.replace("rounded-button-radius border-button-border-width", "rounded-[7px] border-button-border-width"), r)
    expect(c.proposals).toEqual([])
    expect(c.unmapped.map((u) => u.why)).toEqual([expect.stringContaining("rounded-[7px] isn't on the design system's scale")])
    // Parentheses and commas inside the brackets belong to the class (found on a real project).
    const fn = changesOf("button", theirs, theirs.replace("rounded-button-radius border-button-border-width", "rounded-button-radius max-md:pb-[max(env(safe-area-inset-bottom),1rem)] border-button-border-width"), r)
    expect(fn.unmapped.map((u) => u.why)).toEqual([expect.stringMatching(/^max-md:pb-\[max\(env\(safe-area-inset-bottom\),1rem\)\] isn't on the design system's scale/)])
  })

  it("reads classes from a line's strings only: a comment or text is a markup or text change", () => {
    expect(lineClasses(`  "[&_svg:not([class*='size-'])]:size-4 rounded-lg", // the icon's size`)).toEqual(["[&_svg:not([class*='size-'])]:size-4", "rounded-lg"])
    expect(lineClasses(`{/* a "quoted" note */} <span className="sr-only">Close</span>`)).toEqual(["sr-only"])
    const theirs = data.styles["base-nova"]!.button!.shadgentic
    const line = theirs.split("\n").find((l) => l.includes("rounded-button-radius"))!
    const why = (yours: string) => changesOf("button", theirs, yours, r).unmapped.map((u) => u.why)
    expect(why(theirs.replace(line, `${line} // don't round these`))).toEqual(["markup or text changed, not a class, so it stays a code change."])
    expect(why(theirs.replace(line, `// Buttons follow the brand's radius.\n${line}`))).toEqual(["markup or text changed, not a class, so it stays a code change."])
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
    // shadcn's Card radius follows the readable card/radius in a company's design system: the change goes there.
    expect(r).toMatchObject({ ok: true, proposal: { origin: { kind: "code", author: "Ada" }, intent, changes: [{ token: "sg.token.sg-component.card.radius", after: { alias: "sg.token.radius.lg" } }] } })
    // Proposing doesn't touch the project's files.
    expect(readFileSync(join(ui, "card.tsx"), "utf8")).toContain("rounded-lg")

    // Restoring waits until the token follows the proposed value, then puts its class back.
    expect(restore(project, data)).toMatchObject({ restored: [], waiting: [{ token: "sg.token.component.card.radius" }] })
    // Merged.
    const applied = applyProposal(tokenSetsOf(readSpecification(join(project, "design-system")).documents), r.proposal)
    if (!applied.ok) throw new Error([...applied.stale, ...applied.conflicts].join("; "))
    for (const f of applied.files) writeFileSync(join(project, "design-system", f.path), f.content)
    expect(restore(project, data)).toMatchObject({ restored: [{ token: "sg.token.component.card.radius" }], waiting: [] })
    expect(readFileSync(join(ui, "card.tsx"), "utf8")).toBe(data.styles["base-nova"]!.card!.shadgentic)
    expect(componentChanges(project, data).proposals).toEqual([])
  })

  it("finds hand edits to the stylesheet, refuses values off the scale, and doesn't find them again once merged", () => {
    const template = mkdtempSync(join(tmpdir(), "sg-template-"))
    makeTemplate(reference, template)
    const project = join(mkdtempSync(join(tmpdir(), "sg-propose-")), "app")
    init({ template, target: project, name: "app", cliVersion: "0.1.0" })
    const git = (...a: string[]) => execFileSync("git", ["-C", project, ...a], { stdio: "pipe" })
    git("init", "-q")
    git("config", "user.name", "Ada")
    git("config", "user.email", "a@a")
    git("add", ".")
    git("commit", "-qm", "init")
    expect(stylesheetChanges(project)).toEqual({ proposals: [], refused: [] })

    const sheet = join(project, "styles/shadgentic.css")
    const css = readFileSync(sheet, "utf8")
    const edited = css
      // A scale value: proposed as the token's new value.
      .replace("--base-font-size-lg: 1.125rem;", "--base-font-size-lg: 1.25rem;")
      // Another token's variable: proposed as following that token.
      .replace("--sg-card-radius: var(--radius-xl);", "--sg-card-radius: var(--radius-lg);")
      // A component's own value: only a scale token has one.
      .replace("--sg-button-size-sm-radius: 0.5rem;", "--sg-button-size-sm-radius: 0.75rem;")
    expect(edited).not.toBe(css)
    writeFileSync(sheet, edited)
    const found = stylesheetChanges(project)
    expect(found.proposals.map((p) => [p.name, p.token, p.value ?? p.alias])).toEqual([
      ["--sg-card-radius", "sg.token.sg-component.card.radius", "sg.token.radius.lg"],
      ["--base-font-size-lg", "sg.token.base.font-size.lg", "1.25rem"],
    ].sort((a, b) => css.indexOf(`${a[0]}:`) - css.indexOf(`${b[0]}:`)))
    expect(found.refused).toEqual([{ name: "--sg-button-size-sm-radius", dark: false, now: "0.75rem", reason: "not a scale value, not proposed" }])
    // A colour with transparency says which tokens it can follow instead.
    writeFileSync(sheet, edited.replace(/(--sg-dialog-overlay-color: )[^;]+;/, "$1oklch(1 0 0 / 0.8);"))
    expect(stylesheetChanges(project).refused.find((x) => x.name === "--sg-dialog-overlay-color")?.reason).toBe("not a scale value, not proposed. A colour with transparency follows an alpha token, the colour at that opacity: npx shadgentic propose --token sg.token.sg-component.dialog.overlay.color --alias sg.token.semantic.alpha.background.80")
    writeFileSync(sheet, edited)

    // From the command line: one numbered list, sent as one proposal; without a terminal the reason must be given.
    const cli = (...a: string[]) => spawnSync(process.execPath, [new URL("../src/cli.ts", import.meta.url).pathname, "propose", "--dir", project, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    const noReason = cli("--all")
    expect([noReason.status, noReason.stderr]).toEqual([1, expect.stringContaining("Say why you propose it")])
    // A dry run asks nothing and says in words what would happen: the edit off the scale stops it.
    const dry = cli("--dry-run")
    expect(dry.stdout).toMatch(/^1\. stylesheet: --sg-card-radius: .*\n2\. stylesheet: --base-font-size-lg: .*\n/m)
    expect(dry.stdout).toContain("Stylesheet: --sg-button-size-sm-radius: 0.75rem: not a scale value, not proposed")
    expect(dry.stdout).toContain('Dry run: nothing was committed, pushed or sent.\nWould propose "Stylesheet: ')
    expect(dry.stdout).toContain("Couldn't propose it from here: styles/shadgentic.css has edits besides the ones you're proposing.")
    expect(dry.stdout).not.toContain("{")
    writeFileSync(sheet, edited.replace("--sg-button-size-sm-radius: 0.75rem;", "--sg-button-size-sm-radius: 0.5rem;"))
    const clean = cli("--dry-run", "--only", "2")
    expect([clean.status, clean.stdout]).toEqual([1, expect.stringContaining("Couldn't propose it from here: styles/shadgentic.css has edits besides")])
    const both = cli("--dry-run")
    expect(both.status).toBe(0)
    expect(both.stdout).toMatch(/On a new branch, shadgentic\/stylesheet-[a-z-]+, changing:\n  design-system\/contracts\/.*\n(  .*\n)*  styles\/shadgentic.css\n  design-system\/evidence\/figma\/agreed-values.json\n$/)


    // Sent and merged: the contracts now generate the edited values, so they aren't found again. (The
    // merged pull request also rewrites the stylesheet, line heights that follow the font size included.)
    const r = proposalFor(project, found.proposals.map((p) => ({ token: p.token, ...(p.alias ? { alias: p.alias } : { value: p.value }), dark: p.dark })), { title: "Type and cards", why: "Brand refresh." })
    if (!r.ok) throw new Error(r.errors.join("; "))
    const spec = readSpecification(join(project, "design-system"))
    const applied = applyProposal(tokenSetsOf(spec.documents), r.proposal)
    if (!applied.ok) throw new Error([...applied.stale, ...applied.conflicts].join("; "))
    for (const f of applied.files) writeFileSync(join(project, "design-system", f.path), f.content)
    const after = stylesheetChanges(project)
    expect(after.proposals).toEqual([])
    expect(after.refused.map((u) => u.name)).not.toContain("--base-font-size-lg")
    expect(after.refused.map((u) => u.name)).not.toContain("--sg-card-radius")
  })

  it("sends hosted sign-ins to hosted Studio, others to Studio on this computer", () => {
    expect(studioFor("sgp_abc")).toBe("https://studio.shadgentic.com")
    expect(studioFor("localpairingtoken1234567890")).toBe("http://127.0.0.1:4317")
  })
})
