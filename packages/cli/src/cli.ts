#!/usr/bin/env node
// shadgentic: the command for company repositories (M6).
//   shadgentic init <directory> [--name <package name>]   create a repository from the Shadgentic design system, or add it to an existing app
//   shadgentic check [directory]                           verify contracts, stylesheet and recorded Figma state
//   shadgentic adopt [directory] [--write] [--all]         move a shadcn/ui project's components onto Shadgentic, keeping its changes
//   shadgentic login                                       sign in to Studio in your browser
//   shadgentic propose -m "<why>" [-t "<title>"] [--all | --only 1,3] [--dry-run]
//                                                          propose your components' class changes as token changes, with a reason
//   shadgentic propose --token <token> (--value <css> | --alias <token>) -m "<why>" [-t "<title>"] [--dry-run]
//   shadgentic propose --restore                         after approved proposals merge, put the token classes back

import { existsSync, mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { createInterface } from "node:readline/promises"
import { intentOf, type CodeChangeRequest } from "@shadgentic/sync"
import { adopt, type AdoptData } from "./adopt.ts"
import { componentChanges, proposalFor, restore, savedCode, send, signIn } from "./propose.ts"
import { check } from "./check.ts"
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
const tokenId = (t: string) => (t.startsWith("sg.token.") ? t : `sg.token.${t}`)

if (command === "init") {
  const target = positional[0]
  if (!target) {
    process.stderr.write("usage: shadgentic init <directory> [--name <package name>]\n")
    process.exit(2)
  }
  // Run from a source checkout (the .ts file itself), the template is built from the specification beside
  // it on every run: the built template/ is a gitignored output that silently falls behind the contracts.
  const source = resolve(here, "../specification")
  const fromSource = import.meta.url.endsWith(".ts") && existsSync(join(source, "contracts"))
  const template = fromSource ? join(mkdtempSync(join(tmpdir(), "shadgentic-template-")), "template") : resolve(here, "template")
  if (fromSource) makeTemplate(source, template)
  if (!existsSync(template)) {
    process.stderr.write("This installation has no template (build the package first).\n")
    process.exit(1)
  }
  try {
    const out = init({ template, target: resolve(target), name: opt("--name") ?? basename(resolve(target)).toLowerCase(), cliVersion: version })
    const kept = out.kept.length ? `Kept the existing ${out.kept.join(", ")}: add "shadgentic" to your devDependencies.\n` : ""
    process.stdout.write(`Wrote into ${target}:\n${out.written.map((p) => `  ${p}\n`).join("")}${kept}Next: install (npm install), then run \`npx shadgentic check\`.\n`)
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`)
    process.exit(1)
  }
} else if (command === "check") {
  const r = check(resolve(positional[0] ?? "."))
  for (const s of r.sections) {
    process.stdout.write(`${s.problems.length ? "✗" : "✓"} ${s.name}${s.problems.length ? `: ${s.problems.length} problem(s)` : ""}\n`)
    for (const p of s.problems.slice(0, 20)) process.stdout.write(`    ${p}\n`)
  }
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
  const why = opt("-m") ?? opt("--message")
  if (!why) fail('Say why you propose it: shadgentic propose -m "Rounder buttons for the new brand"')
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
    const data = await adoptData()
    let found: ReturnType<typeof componentChanges>
    try {
      found = componentChanges(project, data)
    } catch (e) {
      fail((e as Error).message)
    }
    for (const u of found.unmapped) process.stdout.write(`Not a token change, not proposed: ${u.component}: ${u.line}\n`)
    const list = found.proposals
    if (!list.length) {
      process.stdout.write("No token changes in your components: they match Shadgentic's, apart from what's listed above.\n")
      process.exit(0)
    }
    list.forEach((p, i) => process.stdout.write(`${i + 1}. ${p.component}: ${p.token.replace(/^sg\.token\./, "")} follows ${p.to.replace(/^sg\.token\./, "")} (${p.because})\n`))
    let answer = rest.includes("--all") ? "all" : opt("--only")
    if (answer === undefined) {
      if (!process.stdin.isTTY) fail("Choose what to propose: --all, or --only with the numbers above (e.g. --only 1,3).")
      const rl = createInterface({ input: process.stdin, output: process.stdout })
      answer = (await rl.question("Propose which? all, or numbers like 1,3 [all]: ")).trim() || "all"
      rl.close()
    }
    const picked = answer === "all" ? list : answer.split(",").map((n) => list[Number(n.trim()) - 1])
    if (!picked.length || picked.some((p) => !p)) fail(`Pick numbers from 1 to ${list.length}.`)
    const chosen = picked as typeof list
    // A change under a dark: variant is the token's dark-mode value.
    requests = [...new Map(chosen.map((p) => [`${p.token}|${p.because.startsWith("dark:")}`, { token: p.token, alias: p.to, dark: p.because.startsWith("dark:") }])).values()]
    // "Card: radius, bg" — the components and what changes, when no -t is given.
    const words = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).replace(/-/g, " ")
    title = [...new Set(chosen.map((p) => p.component))].map((c) => `${words(c)}: ${[...new Set(chosen.filter((p) => p.component === c).map((p) => p.token.split(".").slice(4).join(" ")))].join(", ")}`).join("; ")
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
  process.stderr.write('usage: shadgentic init <directory> [--name <package name>] | check [directory] | adopt [directory] [--write] [--all] | login | propose -m "<why>" [--all | --only 1,3] | propose --restore\n')
  process.exit(2)
}
