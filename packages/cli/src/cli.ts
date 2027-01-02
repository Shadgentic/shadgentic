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
//   shadgentic plugin [folder]                             get the Figma plugin from Studio into a folder (default ~/Shadgentic/Figma plugin),
//                                                          to import in Figma until it is on Figma Community; again: updates it
//   shadgentic skills [folder]                             write Shadgentic's skills for AI agents into the project (default .claude/skills);
//                                                          again: updates them
//   shadgentic status [--all]                              your latest requests in Studio and where each is (rejected: the reviewer's
//                                                          message); --all: everyone's
//   shadgentic propose [-m "<why>"] [-t "<title>"] [--all | --only 1,3] [--dry-run]
//                                                          propose your components' class changes and stylesheet edits as token
//                                                          changes, with a reason (asked for when -m is left out in a terminal):
//                                                          your own pull request (a shadgentic/ branch pushed with your git), then
//                                                          waits for the design approval and the merge, and goes back to main, pulled
//   shadgentic propose --token <token> (--value <css> | --alias <token>) -m "<why>" [-t "<title>"] [--dry-run]
//   shadgentic propose --new-token <token> --value <css> -m "<why>" [-t "<title>"] [--dry-run]
//   shadgentic propose --finish                          waits for a proposal you stopped waiting for, then goes back and pulls
//   shadgentic propose --restore                         after proposals sent by an earlier CLI merge, put the token classes back

import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { createInterface } from "node:readline/promises"
import { intentOf, type CodeChangeRequest } from "@shadgentic/sync"
import { adopt, type AdoptData } from "./adopt.ts"
import { addArgs, componentsJson, STARTER, STARTER_PAGE, STYLES, type Style } from "./app.ts"
import { branchName, commitChange, finalForm, follow, preflight, putBack, readPending, savePending, type Pending } from "./branch.ts"
import { componentChanges, openPage, proposalFor, restore, savedCode, send, signIn, studioFor, stylesheetChanges, type StylesheetEdit } from "./propose.ts"
import { check, fix } from "./check.ts"
import { init } from "./init.ts"
import { spin, stopSpinning } from "./spinner.ts"
import { defaultPluginFolder, downloadPlugin, pluginSteps } from "./plugin.ts"
import { SKILLS_FOLDER, skillsText, writeSkills } from "./skills.ts"
import { announceRejections, listRequests, statusText } from "./status.ts"
import { makeTemplate } from "./template.ts"

const here = new URL("..", import.meta.url).pathname
const version = (JSON.parse(readFileSync(resolve(here, "package.json"), "utf8")) as { version: string }).version
const [command, ...rest] = process.argv.slice(2)
const opt = (name: string) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
// Flags start with "-" (-m, --all); a flag's value follows it.
const positional = rest.filter((a, i) => !a.startsWith("-") && !(i > 0 && rest[i - 1]!.startsWith("-")))
function fail(message: string): never {
  stopSpinning()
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
const say = (text: string) => process.stdout.write(text)
/** say and ask that stop the spinner (turning with `text`) while they write, then turn it again. */
function turning(text: string) {
  let s = spin(text)
  return {
    say: (t: string) => {
      s.stop()
      say(t)
      s = spin(text)
    },
    ask: async (q: string) => {
      s.stop()
      const answer = await ask(q)
      s = spin(text)
      return answer
    },
    stop: () => s.stop(),
  }
}
/** Follows a proposal with the spinner turning, and stops it after. */
async function following(text: string, project: string, p: Pending, code: string, once: boolean, withAsk = false) {
  const io = turning(text)
  try {
    return await follow(project, p, code, { say: io.say, ...(withAsk ? { ask: io.ask } : {}) }, once)
  } finally {
    io.stop()
  }
}
const EARLIER = "Checking your earlier proposal in Studio…"
const WAITING = "Waiting for the approval in Studio and the merge in GitHub…"
/** Ctrl+C while waiting only stops the waiting: the proposal goes on in Studio and GitHub. */
const stopWaiting = () =>
  process.once("SIGINT", () => {
    stopSpinning()
    say("\nStopped waiting. Your pull request stays open; once it's merged, `npx shadgentic propose --finish` (or any propose or check) takes you back and pulls.\n")
    process.exit(130)
  })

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
  // A proposal of yours that merged meanwhile: back to the branch you started from, pulled, before checking.
  const waiting = readPending(dir)
  const code = waiting && savedCode()
  if (waiting && code) await following(EARLIER, dir, waiting, code, true)
  // A request of yours rejected since you last looked: said once.
  const signedIn = savedCode()
  if (signedIn) await announceRejections(signedIn, (t) => process.stdout.write(t))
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
  const turn = spin("Checking your design system…")
  const r = check(dir)
  turn.stop()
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
  const turn = spin(write ? "Moving your components onto Shadgentic's…" : "Comparing your components with Shadgentic's…")
  try {
    const data = await adoptData()
    const r = adopt(project, data, { write, all: rest.includes("--all") })
    turn.stop()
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
    turn.stop()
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
  const io = turning("Signing in to Studio…")
  const r = await signIn(io.say)
  io.stop()
  if (!r.ok) fail(`Not signed in: ${r.reason} Run \`shadgentic login\` to try again.`)
  process.stdout.write(`Signed in. Proposals go to ${r.studio}.\n`)
} else if (command === "plugin") {
  const folder = resolve(positional[0] ?? defaultPluginFolder())
  // Signed in: the plugin from that Studio; else the hosted one (or SHADGENTIC_STUDIO).
  const code = savedCode()
  const turn = spin("Downloading the Figma plugin…")
  const got = await downloadPlugin(code ? studioFor(code) : (process.env.SHADGENTIC_STUDIO ?? "https://studio.shadgentic.com"), folder)
  turn.stop()
  if (!got.ok) fail(got.reason)
  process.stdout.write(pluginSteps(folder, got.version))
} else if (command === "skills") {
  const folder = positional[0] ?? SKILLS_FOLDER
  process.stdout.write(skillsText(folder, writeSkills(resolve(here, "skills"), resolve(folder))))
} else if (command === "status") {
  const code = savedCode()
  if (!code) fail("Sign in to Studio first: shadgentic login")
  const all = rest.includes("--all")
  const turn = spin("Asking Studio…")
  const list = await listRequests(code, all)
  turn.stop()
  if (!list.ok) fail(list.reason)
  process.stdout.write(statusText(list, all))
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
} else if (command === "propose" && rest.includes("--finish")) {
  const project = resolve(opt("--dir") ?? ".")
  const p = readPending(project)
  if (!p) {
    process.stdout.write("Nothing to finish: no proposal of yours is waiting here.\n")
    process.exit(0)
  }
  const code = savedCode()
  if (!code) fail("Sign in to Studio first: shadgentic login")
  process.stdout.write(`Waiting for design approval and merge of ${p.label}${p.pullRequest ? ` (pull request #${p.pullRequest.number})` : ""}… (Ctrl+C to stop waiting)\n`)
  stopWaiting()
  const r = await following(WAITING, project, p, code, false, !!process.stdin.isTTY)
  process.exit(r === "stopped" ? 1 : 0)
} else if (command === "propose") {
  const project = resolve(opt("--dir") ?? ".")
  const dry = rest.includes("--dry-run")
  let why = opt("-m") ?? opt("--message")
  // Without -m the reason is asked for, after what's found is shown; a script must give it (a dry run needs none).
  if (!why && !dry && !process.stdin.isTTY) fail('Say why you propose it: shadgentic propose -m "Rounder buttons for the new brand"')
  // A proposal still waiting is finished first (its merge brings the developer back to main).
  if (!dry && readPending(project)) {
    const code = savedCode()
    if (code) await following(EARLIER, project, readPending(project)!, code, true)
  }
  // A request of yours rejected since you last looked: said once.
  const signedIn = savedCode()
  if (signedIn && !dry) await announceRejections(signedIn, (t) => process.stdout.write(t))
  let requests: (CodeChangeRequest & { dark?: boolean })[]
  let title: string
  let lines: string[]
  let edits: StylesheetEdit[] = []
  const token = opt("--token")
  const added = opt("--new-token")
  if (added) {
    const value = opt("--value")
    if (!value) fail("Give the new token its value: --value <css>, for example --value 2.75rem.")
    requests = [{ token: tokenId(added), value: value!, new: true }]
    title = `${added.replace(/^sg\.token\./, "")}: new token, ${value}`
    lines = [title]
  } else if (token) {
    const value = opt("--value")
    const alias = opt("--alias")
    if (!value === !alias) fail("Give the token either --value <css> or --alias <token>.")
    requests = [{ token: tokenId(token), ...(value ? { value } : { alias: tokenId(alias ?? "") }) }]
    title = `${token.replace(/^sg\.token\./, "")}: ${value ?? `follows ${alias}`}`
    lines = [title]
  } else {
    const name = (t: string) => t.replace(/^sg\.token\./, "")
    let found: ReturnType<typeof componentChanges> = { proposals: [], unmapped: [] }
    let sheet: ReturnType<typeof stylesheetChanges>
    const turn = spin("Comparing your components and stylesheet with Shadgentic's…")
    try {
      sheet = stylesheetChanges(project)
      // A project without components.json has no components to compare, only its stylesheet.
      if (existsSync(join(project, "components.json"))) found = componentChanges(project, await adoptData())
    } catch (e) {
      fail((e as Error).message)
    }
    turn.stop()
    if (found.unmapped.length) process.stdout.write(`Not sent to Studio:\n${found.unmapped.map((u) => `  ${u.component}: ${u.why}\n`).join("")}`)
    const where = (e: { name: string; dark: boolean }) => `${e.name}${e.dark ? " (dark)" : ""}`
    for (const u of sheet.refused) process.stdout.write(`Stylesheet: ${where(u)}: ${u.now}: ${u.reason}\n`)
    // One numbered list: component class changes, then stylesheet edits.
    type Item = { line: string; request: CodeChangeRequest & { dark?: boolean }; part: [string, string]; edit?: StylesheetEdit }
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
        edit: e,
      })),
    ]
    if (!list.length) {
      process.stdout.write(`No token changes in your components or stylesheet: they match Shadgentic's${found.unmapped.length || sheet.refused.length ? ", apart from what's listed above" : ""}.\n`)
      process.exit(0)
    }
    list.forEach((p, i) => process.stdout.write(`${i + 1}. ${p.line}\n`))
    // One change, or a dry run: nothing to choose.
    let answer = rest.includes("--all") || list.length === 1 ? "all" : opt("--only")
    if (answer === undefined && dry) answer = "all"
    if (answer === undefined) {
      if (!process.stdin.isTTY) fail("Choose what to propose: --all, or --only with the numbers above (e.g. --only 1,3).")
      answer = (await ask("Send which changes to Studio? Press Enter for all, or type their numbers (e.g. 1,3): ")) || "all"
    }
    const picked = answer === "all" ? list : answer.split(",").map((n) => list[Number(n.trim()) - 1])
    if (!picked.length || picked.some((p) => !p)) fail(`Pick numbers from 1 to ${list.length}.`)
    const chosen = picked as Item[]
    // A change under a dark: variant (or in .dark) is the token's dark-mode value; one request per token and mode.
    requests = [...new Map(chosen.map((p) => [`${p.request.token}|${!!p.request.dark}`, p.request])).values()]
    // "Card: radius, bg" — what changes, when no -t is given.
    title = [...new Set(chosen.map((p) => p.part[0]))].map((c) => `${c}: ${[...new Set(chosen.filter((p) => p.part[0] === c).map((p) => p.part[1]))].join(", ")}`).join("; ")
    lines = chosen.map((p) => p.line)
    // The picked stylesheet edits are written in their final form; any other edit there refuses (it would be lost).
    edits = chosen.flatMap((p) => (p.edit ? [p.edit] : []))
  }
  // Checked before asking why: a proposal that can't start here says so first.
  const blocked = dry ? undefined : preflight(project)
  if (blocked) fail(blocked)
  if (!why && !dry) why = await ask("Why? ")
  const intent = intentOf({ title: opt("-t") ?? opt("--title") ?? title, why: why || "Dry run" })
  if (!intent.ok) fail(intent.reason)
  const preparing = spin("Preparing the change…")
  const r = proposalFor(project, requests, intent.intent)
  if (!r.ok) fail(r.errors.join("\n"))
  const proposal = r.proposal
  const final = finalForm(project, proposal, edits)
  preparing.stop()
  const label = intent.intent.title.replace(/[:;,]/g, "").replace(/\s+/g, " ")
  if (dry) {
    process.stdout.write(`\nDry run: nothing was committed, pushed or sent.\nWould propose "${intent.intent.title}":\n${lines.map((l) => `  ${l}\n`).join("")}`)
    process.stdout.write(final.ok ? `On a new branch, ${branchName(project, intent.intent.title, proposal.id)}, changing:\n${final.files.map((f) => `  ${f.path}\n`).join("")}` : `Couldn't propose it from here: ${final.reason}\n`)
    process.exit(final.ok ? 0 : 1)
  }
  if (!final.ok) fail(final.reason)
  const code = savedCode()
  if (!code) fail("Sign in to Studio first: shadgentic login")
  const branch = branchName(project, intent.intent.title, proposal.id)
  const data = existsSync(join(project, "components.json")) ? await adoptData() : undefined
  const pushing = spin(`Committing and pushing ${branch}…`)
  const committed = commitChange(project, { branch, files: final.files, message: `tokens: ${intent.intent.title}\n\n${intent.intent.why}`, ...(data ? { data } : {}) })
  pushing.stop()
  if (!committed.ok) fail(`${committed.reason}\nNothing was pushed or proposed; your edit is as it was.`)
  const pending: Pending = { start: committed.start, branch, id: proposal.id, label, originals: committed.originals, left: committed.left }
  savePending(project, pending)
  const sending = spin("Sending to Studio…")
  const sent = await send(proposal, code, { name: branch, head: committed.head })
  sending.stop()
  if (!sent.ok || !sent.pullRequest) {
    const back = putBack(project, pending, true)
    fail(`Not sent: ${sent.ok ? "Studio didn't open a pull request (it may be older than this CLI)." : sent.reason}\n${back.ok ? "Nothing was pushed or proposed; your edit is as it was." : back.reason}`)
  }
  pending.pullRequest = sent.pullRequest
  savePending(project, pending)
  process.stdout.write(`Pushed ${branch} and opened pull request #${sent.pullRequest.number}.\n`)
  if (sent.check) process.stdout.write(`! ${sent.check}\n`)
  if (!process.stdin.isTTY) {
    process.stdout.write(`${sent.pullRequest.url}\nOnce it's approved and merged, run \`npx shadgentic propose --finish\` to go back to ${committed.start} and pull.\n`)
    process.exit(0)
  }
  await ask("Press Enter to open the pull request…")
  openPage(sent.pullRequest.url, studioFor(code))
  process.stdout.write("Waiting for design approval and merge… (Ctrl+C to stop waiting)\n")
  stopWaiting()
  const followed = await following(WAITING, project, pending, code, false, true)
  process.exit(followed === "stopped" ? 1 : 0)
} else {
  process.stderr.write('usage: shadgentic init <directory> [--style radix-nova|base-nova] [--name <package name>] | add <component...> | check [directory] [--fix] | adopt [directory] [--write] [--all] | login | plugin [folder] | skills [folder] | status [--all] | propose [-m "<why>"] [--all | --only 1,3] [--dry-run] | propose --token <token> (--value <css> | --alias <token>) -m "<why>" | propose --new-token <token> --value <css> -m "<why>" | propose --finish | propose --restore\n')
  process.exit(2)
}
