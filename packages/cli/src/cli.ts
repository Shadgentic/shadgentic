#!/usr/bin/env node
// shadgentic: the command for company repositories (M6).
//   shadgentic init <directory> [--style radix-nova|base-nova] [--name <package name>]
//                                                          a new or empty folder: create a Next.js app with Shadgentic and a starter page;
//                                                          an existing app or repository: add Shadgentic to it
//                                                          --no-app: only the design system, in a new folder too
//   shadgentic add <component...>                          add Shadgentic components (button, @shadgentic/card) with the shadcn CLI
//   shadgentic check [directory] [--fix]                   verify contracts and stylesheet (--fix first writes stylesheet edits to the contracts); warns when Figma is behind
//   shadgentic adopt [directory] [--write] [--all]         move a shadcn/ui project's components onto Shadgentic, keeping its changes
//   shadgentic login                                       sign in to Studio in your browser
//   shadgentic propose [-m "<why>"] [-t "<title>"] [--all | --only 1,3] [--dry-run]
//                                                          propose your components' class changes and stylesheet edits as token
//                                                          changes, with a reason (asked for when -m is left out in a terminal)
//   shadgentic propose --token <token> (--value <css> | --alias <token>) -m "<why>" [-t "<title>"] [--dry-run]
//   shadgentic propose --restore                         after approved proposals merge, put the token classes back

import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { createInterface } from "node:readline/promises"
import { intentOf, type CodeChangeRequest } from "@shadgentic/sync"
import { adopt, type AdoptData } from "./adopt.ts"
import { addArgs, componentsJson, STARTER, STARTER_PAGE, STYLES, type Style } from "./app.ts"
import { componentChanges, proposalFor, restore, savedCode, send, signIn, stylesheetChanges } from "./propose.ts"
import { check, fix } from "./check.ts"
import { init } from "./init.ts"
import { makeTemplate } from "./template.ts"

const here = new URL("..", import.meta.url).pathname
const version = (JSON.parse(readFileSync(resolve(here, "package.json"), "utf8")) as { version: string }).version
const [command, ...rest] = process.argv.slice(2)
const opt = (name: string) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
// Flags start with "-" (-m, --all); a flag's value follows it.
const positional = rest.filter((a, i) => !a.startsWith("-") && !(i > 0 && rest[i - 1]!.startsWith("-")))
function fail(message: string): never {
  process.stderr.write(`${message}\n`)
  process.exit(1)
}
/** The components adopt and propose compare with: built fresh when run from a source checkout (the built file can fall behind). */
async function adoptData(): Promise<AdoptData> {
  // A computed path: the published build has no scripts/ and doesn't compile them.
  const script = resolve(here, "scripts/adopt-data.ts")
  if (import.meta.url.endsWith(".ts") && existsSync(script)) return ((await import(script)) as { adoptData(): Promise<AdoptData> }).adoptData()
  return JSON.parse(readFileSync(resolve(here, "adopt-data.json"), "utf8")) as AdoptData
}
/** Runs a command with its output shown; false when it fails. */
const run = (cmd: string, args: string[], cwd: string) => spawnSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" }).status === 0
/** One answer typed in the terminal. */
async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question(question)).trim()
  rl.close()
  return answer
}
const tokenId = (t: string) => (t.startsWith("sg.token.") ? t : `sg.token.${t}`)

if (command === "init") {
  const target = positional[0]
  if (!target) {
    process.stderr.write("usage: shadgentic init <directory> [--style radix-nova|base-nova] [--name <package name>] [--no-app]\n")
    process.exit(2)
  }
  const style = (opt("--style") ?? "radix-nova") as Style
  if (!STYLES.includes(style)) fail(`--style is radix-nova (Radix) or base-nova (Base UI), not "${style}".`)
  // Run from a source checkout (the .ts file itself), the template is built from the specification beside
  // it on every run: the built template/ is a gitignored output that silently falls behind the contracts.
  const source = resolve(here, "../specification")
  const fromSource = import.meta.url.endsWith(".ts") && existsSync(join(source, "contracts"))
  const template = fromSource ? join(mkdtempSync(join(tmpdir(), "shadgentic-template-")), "template") : resolve(here, "template")
  if (fromSource) makeTemplate(source, template)
  if (!existsSync(template)) fail("This installation has no template (build the package first).")
  const dir = resolve(target)
  // A new or empty folder becomes a Next.js app first (unless --no-app: the design system alone); anything else is set up where it is.
  const fresh = !rest.includes("--no-app") && (!existsSync(dir) || readdirSync(dir).length === 0)
  if (fresh) {
    process.stdout.write(`Creating a Next.js app in ${target}…\n`)
    if (!run("npx", ["--yes", "create-next-app@latest", dir, "--ts", "--tailwind", "--eslint", "--app", "--src-dir", "--import-alias", "@/*", "--use-npm", "--yes"], process.cwd())) fail("create-next-app didn't finish; nothing else was done.")
  }
  let out: ReturnType<typeof init>
  try {
    out = init({ template, target: dir, name: opt("--name") ?? basename(dir).toLowerCase(), cliVersion: version, style })
  } catch (e) {
    fail((e as Error).message)
  }
  const kept = out.kept.includes("package.json") ? `Kept the existing package.json: add "shadgentic" to your devDependencies.\n` : ""
  process.stdout.write(`Wrote into ${target}:\n${out.written.map((p) => `  ${p}\n`).join("")}${kept}${out.notes.map((n) => `${n}\n`).join("")}`)
  if (!fresh) {
    process.stdout.write("Next: install (npm install), then add components (`npx shadgentic add button`) and run `npx shadgentic check`.\n")
    process.exit(0)
  }
  if (!run("npm", ["install"], dir)) fail("npm install didn't finish. Run it in the app, then `npx shadgentic add " + STARTER.join(" ") + "`.")
  if (!run("npx", addArgs(STARTER, { yes: true }), dir)) fail(`Adding the starter components didn't finish. Run \`npx shadgentic add ${STARTER.join(" ")}\` in the app.`)
  writeFileSync(join(dir, "src/app/page.tsx"), STARTER_PAGE)
  // The browser tab and search snippet say the app's name, not create-next-app's placeholder.
  const layout = join(dir, "src/app/layout.tsx")
  if (existsSync(layout)) writeFileSync(layout, readFileSync(layout, "utf8").replace('"Create Next App"', JSON.stringify(basename(dir))).replace('"Generated by create next app"', '"Built with Shadgentic"'))
  // create-next-app made the repository and its first commit; this is the second.
  const committed = run("git", ["add", "-A"], dir) && run("git", ["commit", "-q", "-m", "Set up Shadgentic"], dir)
  process.stdout.write(`\nYour app is ready${committed ? "" : " (not committed: commit it yourself)"}. Start it:\n  cd ${target}\n  npm run dev\nThen add components as your screens need them: npx shadgentic add dialog\n`)
} else if (command === "check") {
  const dir = resolve(positional[0] ?? ".")
  if (rest.includes("--fix")) {
    let f: ReturnType<typeof fix>
    try {
      f = fix(dir)
    } catch (e) {
      fail((e as Error).message)
    }
    if (f.errors.length) process.stdout.write(`Nothing written: the stylesheet edits can't go into the contracts as they are.\n${f.errors.map((e) => `    ${e}\n`).join("")}`)
    else if (f.written.length) process.stdout.write(`Written to the contracts and the stylesheet:\n${f.written.map((w) => `    ${w}\n`).join("")}`)
    else process.stdout.write("No stylesheet edits to write.\n")
    if (f.refused.length) process.stdout.write(`Left in the stylesheet, not written:\n${f.refused.map((r) => `    ${r}\n`).join("")}`)
  }
  const r = check(dir)
  for (const s of r.sections) {
    process.stdout.write(`${s.problems.length ? "✗" : "✓"} ${s.name}${s.problems.length ? `: ${s.problems.length} problem(s)` : ""}\n`)
    for (const p of s.problems.slice(0, 20)) process.stdout.write(`    ${p}\n`)
  }
  for (const w of r.warnings) process.stdout.write(`! ${w}\n`)
  if (!r.ok && !rest.includes("--fix") && r.sections.find((s) => s.name === "Stylesheet")?.problems.length) process.stdout.write("Edited the stylesheet by hand? `shadgentic check --fix` writes the edits to the contracts.\n")
  process.exit(r.ok ? 0 : 1)
} else if (command === "adopt") {
  const project = resolve(positional[0] ?? ".")
  const write = rest.includes("--write")
  try {
    const data = await adoptData()
    const r = adopt(project, data, { write, all: rest.includes("--all") })
    const by = (s: string) => r.components.filter((c) => c.status === s)
    const line = (label: string, list: { name: string; conflicts?: number }[], detail = "") => list.length && process.stdout.write(`${label} (${list.length}): ${list.map((c) => c.name + (c.conflicts ? ` (${c.conflicts})` : "")).join(", ")}${detail}\n`)
    line("Replaced, unchanged in your project", by("replaced"))
    line("Merged, your changes kept", by("merged"))
    line("Conflicts to resolve, marked in the file", by("conflicts"), " — resolve the <<<<<<< blocks like a git conflict")
    line("Added", by("added"))
    if (r.shared.length) process.stdout.write(`Shared files: ${r.shared.join(", ")}\n`)
    for (const p of r.proposals) process.stdout.write(`Token proposal: ${p.component}: ${p.token} → ${p.to} (${p.because})\n`)
    if (r.proposals.length) process.stdout.write("Your component kept Shadgentic's token class; apply these proposals in Studio so the value follows in Figma and code.\n")
    if (r.dependencies.length) process.stdout.write(`Install: npm install ${r.dependencies.join(" ")}\n`)
    process.stdout.write(write ? `Written. Review with \`git diff\`${r.proposals.length ? "; proposals in shadgentic-adopt.json" : ""}, then run \`npx shadgentic check\`.\n` : "Nothing written. Run again with --write to apply (needs a clean git working tree).\n")
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`)
    process.exit(1)
  }
} else if (command === "add") {
  const project = resolve(opt("--dir") ?? ".")
  let args: string[]
  try {
    args = addArgs(positional)
  } catch (e) {
    fail((e as Error).message)
  }
  // The registry first, as init writes it: without it the shadcn CLI doesn't know @shadgentic.
  const components = componentsJson(project)
  if (components) {
    writeFileSync(join(project, components.path), components.content)
    process.stdout.write("Pointed components.json at Shadgentic's components.\n")
  }
  process.exit(run("npx", args, project) ? 0 : 1)
} else if (command === "login") {
  const r = await signIn((text) => process.stdout.write(text))
  if (!r.ok) fail(`Not signed in: ${r.reason} Run \`shadgentic login\` to try again.`)
  process.stdout.write(`Signed in. Proposals go to ${r.studio}.\n`)
} else if (command === "propose" && rest.includes("--restore")) {
  const project = resolve(opt("--dir") ?? ".")
  let r: ReturnType<typeof restore>
  try {
    r = restore(project, await adoptData())
  } catch (e) {
    fail((e as Error).message)
  }
  const name = (t: string) => t.replace(/^sg\.token\./, "")
  for (const p of r.restored) process.stdout.write(`Restored ${p.component}: ${p.because.split(" → ").reverse().join(" → ")} (${name(p.token)} now follows ${name(p.to)})\n`)
  for (const p of r.waiting) process.stdout.write(`Not yet: ${p.component}: ${name(p.token)} doesn't follow ${name(p.to)} in your design system yet (still in review, or declined)\n`)
  if (!r.restored.length && !r.waiting.length) process.stdout.write("Nothing to restore: your components use their token classes.\n")
} else if (command === "propose") {
  const project = resolve(opt("--dir") ?? ".")
  let why = opt("-m") ?? opt("--message")
  // Without -m the reason is asked for, after what's found is shown; a script must give it.
  if (!why && !process.stdin.isTTY) fail('Say why you propose it: shadgentic propose -m "Rounder buttons for the new brand"')
  let requests: (CodeChangeRequest & { dark?: boolean })[]
  let title: string
  const token = opt("--token")
  if (token) {
    const value = opt("--value")
    const alias = opt("--alias")
    if (!value === !alias) fail("Give the token either --value <css> or --alias <token>.")
    requests = [{ token: tokenId(token), ...(value ? { value } : { alias: tokenId(alias ?? "") }) }]
    title = `${token.replace(/^sg\.token\./, "")}: ${value ?? `follows ${alias}`}`
  } else {
    const name = (t: string) => t.replace(/^sg\.token\./, "")
    let found: ReturnType<typeof componentChanges> = { proposals: [], unmapped: [] }
    let sheet: ReturnType<typeof stylesheetChanges>
    try {
      sheet = stylesheetChanges(project)
      // A project without components.json has no components to compare, only its stylesheet.
      if (existsSync(join(project, "components.json"))) found = componentChanges(project, await adoptData())
    } catch (e) {
      fail((e as Error).message)
    }
    if (found.unmapped.length) process.stdout.write(`Not sent to Studio:\n${found.unmapped.map((u) => `  ${u.component}: ${u.why}\n`).join("")}`)
    const where = (e: { name: string; dark: boolean }) => `${e.name}${e.dark ? " (dark)" : ""}`
    for (const u of sheet.refused) process.stdout.write(`Stylesheet: ${where(u)}: ${u.now}: ${u.reason}\n`)
    // One numbered list: component class changes, then stylesheet edits.
    type Item = { line: string; request: CodeChangeRequest & { dark?: boolean }; part: [string, string] }
    const words = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).replace(/-/g, " ")
    const list: Item[] = [
      ...found.proposals.map((p) => {
        const dark = p.because.startsWith("dark:")
        return { line: `${p.component}: ${name(p.token)} follows ${name(p.to)} (${p.because})`, request: { token: p.token, alias: p.to, dark }, part: [words(p.component), p.token.split(".").slice(4).join(" ")] as [string, string] }
      }),
      ...sheet.proposals.map((e) => ({
        line: `stylesheet: ${where(e)}: ${e.alias ? `${name(e.token)} follows ${name(e.alias)}` : `${name(e.token)} is ${e.value}`} (${e.was} → ${e.now})`,
        request: { token: e.token, ...(e.alias ? { alias: e.alias } : { value: e.value }), dark: e.dark },
        part: ["Stylesheet", name(e.token)] as [string, string],
      })),
    ]
    if (!list.length) {
      process.stdout.write("No token changes in your components or stylesheet: they match Shadgentic's, apart from what's listed above.\n")
      process.exit(0)
    }
    list.forEach((p, i) => process.stdout.write(`${i + 1}. ${p.line}\n`))
    let answer = rest.includes("--all") ? "all" : opt("--only")
    if (answer === undefined) {
      if (!process.stdin.isTTY) fail("Choose what to propose: --all, or --only with the numbers above (e.g. --only 1,3).")
      answer = (await ask("Propose which? all, or numbers like 1,3 [all]: ")) || "all"
    }
    const picked = answer === "all" ? list : answer.split(",").map((n) => list[Number(n.trim()) - 1])
    if (!picked.length || picked.some((p) => !p)) fail(`Pick numbers from 1 to ${list.length}.`)
    const chosen = picked as Item[]
    // A change under a dark: variant (or in .dark) is the token's dark-mode value; one request per token and mode.
    requests = [...new Map(chosen.map((p) => [`${p.request.token}|${!!p.request.dark}`, p.request])).values()]
    // "Card: radius, bg" — what changes, when no -t is given.
    title = [...new Set(chosen.map((p) => p.part[0]))].map((c) => `${c}: ${[...new Set(chosen.filter((p) => p.part[0] === c).map((p) => p.part[1]))].join(", ")}`).join("; ")
  }
  if (!why) {
    why = await ask("Why do you propose it? ")
    if (!(opt("-t") ?? opt("--title"))) title = (await ask(`Title [${title}]: `)) || title
  }
  const intent = intentOf({ title: opt("-t") ?? opt("--title") ?? title, why })
  if (!intent.ok) fail(intent.reason)
  const r = proposalFor(project, requests, intent.intent)
  if (!r.ok) fail(r.errors.join("\n"))
  const proposal = r.proposal
  if (rest.includes("--dry-run")) {
    process.stdout.write(`${JSON.stringify(proposal, null, 2)}\n`)
    process.exit(0)
  }
  const code = savedCode()
  if (!code) fail("Sign in to Studio first: shadgentic login")
  const sent = await send(proposal, code)
  if (!sent.ok) fail(`Not sent: ${sent.reason}`)
  process.stdout.write(`Sent for review: ${sent.url}\n`)
} else {
  process.stderr.write('usage: shadgentic init <directory> [--style radix-nova|base-nova] [--name <package name>] | add <component...> | check [directory] [--fix] | adopt [directory] [--write] [--all] | login | propose [-m "<why>"] [--all | --only 1,3] [--dry-run] | propose --restore\n')
  process.exit(2)
}
