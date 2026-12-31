// `shadgentic propose`, the developer's own pull request: the edit (a value class in a component, a
// value in the stylesheet) is turned into its final form in place, the same files Studio would write
// (changeFiles): the component keeps its token class, and the token now follows the new value, so the
// app looks the same. That is committed on a new branch and pushed with the developer's own git; Studio
// opens the pull request from it. Once it merges, the developer is put back on the branch they started
// from, up to date. Nothing of theirs is ever lost: what isn't part of the change stays as it was, and
// any step git can't do cleanly stops with what to do.

import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { isAbsolute, join, relative } from "node:path"
import { changeFiles, layoutOf, readSpecification, redeclare, type Proposal } from "@shadgentic/sync"
import { projectOf, type AdoptData } from "./adopt.ts"
import { componentChanges, requestStatus, restore, swapBack, type StylesheetEdit } from "./propose.ts"
import { markAnnounced } from "./status.ts"

/** A proposal on its way: what `propose --finish` needs to put the developer back. */
export interface Pending {
  /** The branch they proposed from, and the one holding the change. */
  start: string
  branch: string
  id: string
  /** What the change is, in words: "Button radius". */
  label: string
  pullRequest?: { url: string; number: number }
  /** The files as they were before the change was put in its final form (their edit), to put back if it isn't approved. */
  originals: Record<string, string>
  /** The same files as the change left them: put back only while they still are. */
  left: Record<string, string>
}

export const git = (project: string, ...args: string[]) => {
  const r = spawnSync("git", args, { cwd: project, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() }
}

const pendingFile = (project: string) => {
  const dir = git(project, "rev-parse", "--absolute-git-dir")
  return dir.ok ? join(dir.out, "shadgentic-propose.json") : undefined
}
export function readPending(project: string): Pending | undefined {
  const f = pendingFile(project)
  return f && existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Pending) : undefined
}
export function savePending(project: string, p: Pending) {
  writeFileSync(pendingFile(project)!, `${JSON.stringify(p, null, 2)}\n`)
}
const clearPending = (project: string) => {
  const f = pendingFile(project)
  if (f) rmSync(f, { force: true })
}

/** The repository's main branch on origin (origin/HEAD, else origin/main). */
function mainOf(project: string) {
  const head = git(project, "symbolic-ref", "--short", "-q", "refs/remotes/origin/HEAD")
  return head.ok && head.out ? head.out : "origin/main"
}

/** Why a proposal can't start from here (none: it can). Fetches origin to compare with main. */
export function preflight(project: string): string | undefined {
  const pending = readPending(project)
  if (pending) return `Your last proposal (${pending.label}) isn't finished yet. Run \`npx shadgentic propose --finish\`: it waits for it, then puts you back on ${pending.start}.`
  const start = git(project, "symbolic-ref", "--short", "-q", "HEAD")
  if (!start.ok || !start.out) return "You're not on a branch (detached HEAD). Switch to main first: git switch main"
  if (!git(project, "remote", "get-url", "origin").ok) return "This repository has no origin remote to push the change to. Add it: git remote add origin <url>"
  if (!git(project, "fetch", "--quiet", "origin").ok) return "Can't reach origin to fetch main. Check your connection and try again."
  const main = mainOf(project)
  if (!git(project, "rev-parse", "--verify", "-q", main).ok) return `Can't find ${main}. Push your main branch first.`
  const name = main.replace(/^origin\//, "")
  const ahead = Number(git(project, "rev-list", "--count", `${main}..HEAD`).out)
  if (ahead) return `${start.out} has ${ahead} commit(s) that aren't on ${main} yet, and the pull request would carry them. ${start.out === name ? "Push them first: git push" : `Propose from ${name}: git switch ${name}`}`
  const behind = Number(git(project, "rev-list", "--count", `HEAD..${main}`).out)
  if (behind) return `${name} has ${behind} new commit(s). Get them first: git pull`
  const layout = layoutOf(project)
  if (git(project, "status", "--porcelain", "--", layout.specification).out) return `${layout.specification}/ has changes that aren't committed. Commit or undo them first: the pull request holds only the token change.`
  return undefined
}

/**
 * The change in its final form: the files Studio would write for `proposal` (from the design system and
 * stylesheet as committed), and the stylesheet edits it replaces. Refused when the stylesheet has other
 * edits, which writing it would lose.
 */
export function finalForm(project: string, proposal: Proposal, edits: StylesheetEdit[]): { ok: true; files: { path: string; content: string }[] } | { ok: false; reason: string } {
  const layout = layoutOf(project)
  const committed = git(project, "show", `HEAD:${layout.stylesheet}`)
  if (!committed.ok) return { ok: false, reason: `${layout.stylesheet} isn't committed yet. Commit it first.` }
  // git trims the output: the committed text is read again whole.
  const css = spawnSync("git", ["show", `HEAD:${layout.stylesheet}`], { cwd: project, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout
  const now = readFileSync(join(project, layout.stylesheet), "utf8")
  const others = edits.reduce((text, e) => redeclare(text, e.dark ? ".dark" : ":root", e.name, e.was), now)
  if (others !== css) return { ok: false, reason: `${layout.stylesheet} has edits besides the ones you're proposing. Propose them too, or undo them first (git diff ${layout.stylesheet} shows them).` }
  const r = changeFiles(readSpecification(join(project, layout.specification)), css, layout, proposal)
  if (!r.ok) return { ok: false, reason: r.problems.slice(0, 3).join("; ") || r.reason }
  return { ok: true, files: r.files }
}

/** A branch name from the change's title: shadgentic/button-radius (with the proposal's id when that one is taken). */
export function branchName(project: string, title: string, id: string) {
  const base = `shadgentic/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "change"}`
  const taken = (b: string) => git(project, "rev-parse", "--verify", "-q", `refs/heads/${b}`).ok || !!git(project, "ls-remote", "--heads", "origin", b).out
  return taken(base) ? `${base}-${id.slice(7, 13)}` : base
}

/**
 * Commits the change in its final form on `branch` and pushes it: the files Studio would write, and the
 * components back on their token classes. A value class already committed on the start branch goes back
 * on its token class in the same commit (else main keeps overriding the token after the merge). On any
 * failure the developer is back where they started, with their edit; nothing else in their working tree
 * is touched.
 */
export function commitChange(project: string, o: { branch: string; files: { path: string; content: string }[]; message: string; data?: AdoptData }): { ok: true; head: string; originals: Record<string, string>; left: Record<string, string>; start: string } | { ok: false; reason: string } {
  const start = git(project, "symbolic-ref", "--short", "HEAD").out
  const read = (path: string) => (existsSync(join(project, path)) ? readFileSync(join(project, path), "utf8") : null)
  const paths = o.files.map((f) => f.path)
  /** Components committed with a value class: as committed, back on the token class (their other uncommitted edits stay out), and as the working tree has them. */
  const finals: { path: string; content: string; working: string }[] = []
  // Everything this writes, as it was: put back on failure.
  const before = new Map<string, string | null>(paths.map((p) => [p, read(p)]))
  const originals: Record<string, string> = {}
  for (const p of [layoutOf(project).stylesheet, ...(o.data ? componentPaths(project, o.data) : [])]) {
    const text = read(p)
    if (text !== null) originals[p] = text
  }
  let committed = false
  const back = (reason: string) => {
    if (committed) {
      // What a hook left in the working tree goes too: those files are put back as they were below.
      git(project, "checkout", "--quiet", "HEAD", "--", ...paths)
      git(project, "switch", "--quiet", start)
    } else {
      git(project, "reset", "--quiet", "--", ...paths)
      for (const [p, text] of before) {
        if (text === null) rmSync(join(project, p), { force: true })
        else writeFileSync(join(project, p), text)
      }
      git(project, "switch", "--quiet", start)
    }
    for (const [p, text] of Object.entries(originals)) writeFileSync(join(project, p), text)
    git(project, "branch", "--quiet", "-D", o.branch)
    return { ok: false as const, reason }
  }
  const sw = git(project, "switch", "--quiet", "-c", o.branch)
  if (!sw.ok) return { ok: false, reason: `Couldn't make the branch ${o.branch}: ${sw.err}` }
  for (const f of o.files) writeFileSync(join(project, f.path), f.content)
  // The components go back on their token classes, which now follow the new values.
  if (o.data) {
    try {
      const { restored } = restore(project, o.data)
      const { dir } = projectOf(project, o.data, "propose")
      for (const component of new Set(restored.map((p) => p.component))) {
        const path = relative(project, join(dir.ui, `${component}.tsx`)).split("\\").join("/")
        const committed = spawnSync("git", ["show", `HEAD:${path}`], { cwd: project, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
        if (committed.status !== 0) continue
        const content = swapBack(committed.stdout, restored.filter((p) => p.component === component))
        if (content !== committed.stdout) finals.push({ path, content, working: read(path)! })
      }
    } catch (e) {
      return back(`Couldn't put the components back on their token classes: ${(e as Error).message}`)
    }
    for (const f of finals) {
      writeFileSync(join(project, f.path), f.content)
      paths.push(f.path)
    }
  }
  const add = git(project, "add", "--", ...paths)
  if (!add.ok) return back(`Couldn't stage the change: ${add.err}`)
  // The developer's commit hooks run (lint, secret scanning, policy); what they commit is checked below.
  const commit = git(project, "commit", "--quiet", "-m", o.message, "--", ...paths)
  if (!commit.ok) {
    const said = (commit.err || commit.out).slice(0, 500)
    return back(`${hooksOf(project) ? `Your commit ${hooksOf(project)} refused the commit` : "git refused the commit"}${said ? `:\n${said}` : "."}`)
  }
  committed = true
  const head = git(project, "rev-parse", "HEAD").out
  // Studio checks these files byte for byte: what was committed must be exactly what was written, and nothing else.
  const extra = git(project, "diff", "--name-only", `${start}`, "HEAD").out.split("\n").filter((p) => p && !paths.includes(p))
  const changed = [...o.files, ...finals].filter((f) => spawnSync("git", ["show", `HEAD:${f.path}`], { cwd: project, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout !== f.content).map((f) => f.path)
  if (changed.length || extra.length) {
    const layout = layoutOf(project)
    const who = hooksOf(project) ? `Your commit ${hooksOf(project)}` : "Something in your git setup (a commit hook or a .gitattributes filter)"
    return back(
      [
        ...(changed.length ? [`${who} changed ${changed.join(", ")} when committing.`] : []),
        ...(extra.length ? [`${who} added ${extra.join(", ")} to the commit.`] : []),
        `Studio checks these files byte for byte against what it writes, so they must be committed exactly as Shadgentic writes them. Leave ${layout.specification}/ and ${layout.stylesheet} out of your formatter (for Prettier, list them in .prettierignore), then propose again.`,
      ].join("\n"),
    )
  }
  for (const f of finals) writeFileSync(join(project, f.path), f.working)
  const push = git(project, "push", "--quiet", "-u", "origin", o.branch)
  if (!push.ok) return back(`Couldn't push ${o.branch}: ${push.err}`)
  const left = Object.fromEntries(Object.keys(originals).map((p) => [p, read(p) ?? ""]))
  return { ok: true, head, originals, left, start }
}

/** The commit hooks this repository has, in words ("hook (pre-commit)"), or "" when none. */
function hooksOf(project: string): string {
  const dir = git(project, "rev-parse", "--git-path", "hooks").out
  const names = ["pre-commit", "prepare-commit-msg", "commit-msg", "post-commit"].filter((n) => existsSync(join(isAbsolute(dir) ? dir : join(project, dir), n)))
  return names.length ? `${names.length === 1 ? "hook" : "hooks"} (${names.join(", ")})` : ""
}

/** The component files with proposed value classes (restore swaps those back), repository-relative. */
function componentPaths(project: string, data: AdoptData): string[] {
  if (!existsSync(join(project, "components.json"))) return []
  const { dir } = projectOf(project, data, "propose")
  return [...new Set(componentChanges(project, data).proposals.map((p) => p.component))].map((c) => relative(project, join(dir.ui, `${c}.tsx`)).split("\\").join("/"))
}

/**
 * After the merge: back on the branch they started from, up to date with origin, and the change's branch
 * deleted. Stops (keeping what's needed to try again) when git can't do a step cleanly.
 */
export function finish(project: string, p: Pending): { ok: true; pulled: number } | { ok: false; reason: string } {
  if (git(project, "symbolic-ref", "--short", "HEAD").out !== p.start) {
    const sw = git(project, "switch", "--quiet", p.start)
    if (!sw.ok) return { ok: false, reason: `Couldn't switch back to ${p.start}: ${sw.err}\nCommit or undo your other changes, then run \`npx shadgentic propose --finish\` again.` }
  }
  const was = git(project, "rev-parse", "HEAD").out
  const pull = git(project, "pull", "--quiet", "--ff-only")
  if (!pull.ok) return { ok: false, reason: `Back on ${p.start}, but couldn't pull: ${pull.err}\nYour change is merged on GitHub. Run \`git pull\` yourself and do what it says, then \`npx shadgentic propose --finish\`.` }
  // Merge commits aren't counted: "your change and 2 others" are the commits people made.
  const pulled = Number(git(project, "rev-list", "--count", "--no-merges", `${was}..HEAD`).out)
  git(project, "branch", "--quiet", "-D", p.branch)
  clearPending(project)
  return { ok: true, pulled }
}

/**
 * Not approved (or not sent): back on the branch they started from, with their edit as it was; `drop`
 * deletes the change's branch, here and on origin (which closes the pull request). Refused when they
 * changed those files since.
 */
export function putBack(project: string, p: Pending, drop: boolean): { ok: true } | { ok: false; reason: string } {
  if (git(project, "symbolic-ref", "--short", "HEAD").out !== p.start) {
    const sw = git(project, "switch", "--quiet", p.start)
    if (!sw.ok) return { ok: false, reason: `Couldn't switch back to ${p.start}: ${sw.err}\nCommit or undo your other changes, then run \`npx shadgentic propose --finish\` again.` }
  }
  // Each file is as this left it, or as committed on the start branch (the change was committed only on its own branch).
  const changed = Object.keys(p.originals).filter((f) => {
    const now = existsSync(join(project, f)) ? readFileSync(join(project, f), "utf8") : ""
    return now !== p.left[f] && now !== spawnSync("git", ["show", `HEAD:${f}`], { cwd: project, encoding: "utf8" }).stdout
  })
  if (changed.length) return { ok: false, reason: `You changed ${changed.join(", ")} since proposing. Commit or undo that, then run \`npx shadgentic propose --finish\` again.` }
  for (const [path, text] of Object.entries(p.originals)) writeFileSync(join(project, path), text)
  if (drop) {
    git(project, "branch", "--quiet", "-D", p.branch)
    git(project, "push", "--quiet", "origin", "--delete", p.branch)
  }
  clearPending(project)
  return { ok: true }
}

/** How often Studio is asked while waiting: GitHub is asked each time, within Studio's limit of 30 calls a minute. */
export const POLL_SECONDS = 10

/**
 * Follows the request in Studio: says when it's approved and merged, then finishes (back on the branch
 * they started from, pulled). Not approved: offers to delete the branch and puts their edit back.
 * `once`: looks once (a later propose or check run) and finishes only what's already merged.
 */
export async function follow(project: string, p: Pending, code: string, io: { say(text: string): void; ask?(question: string): Promise<string> }, once = false): Promise<"finished" | "waiting" | "stopped"> {
  let approved = false
  let unreachable = false
  for (;;) {
    const r = await requestStatus(p.id, code)
    if (!r.ok && (r.gone || once)) {
      io.say(`Can't follow your proposal (${p.label}): ${r.reason}\n`)
      return "stopped"
    }
    if (!r.ok && !unreachable) io.say(`${r.reason} Still waiting.\n`)
    unreachable = !r.ok
    if (r.ok) {
      const s = r.status
      if (s.approvedBy && !approved && !once) io.say(`✓ Approved in Studio by ${s.approvedBy}\n`)
      approved ||= !!s.approvedBy
      if (s.merged) {
        io.say(once ? `Your proposal (${p.label}) was merged.\n` : "✓ Merged\n")
        const f = finish(project, p)
        io.say(`${f.ok ? pulledLine(p, f.pulled) : f.reason}\n`)
        return f.ok ? "finished" : "stopped"
      }
      if (s.state === "rejected" || s.state === "stale") {
        const person = s.rejectedBy && s.rejectedBy !== "github"
        const by = person ? ` by ${s.rejectedBy}` : ""
        io.say(`✗ ${s.state === "rejected" ? `Rejected in Studio${by}` : "No longer up to date in Studio"}${s.reason ? `: ${person ? `“${s.reason}”` : s.reason}` : ""}\n`)
        // Said here, so the next propose or check doesn't say it again.
        if (s.state === "rejected") markAnnounced(code, [p.id])
        if (once) {
          io.say("Run `npx shadgentic propose --finish` to put your edit back.\n")
          return "stopped"
        }
        // Without a terminal to ask in, the branch is kept: deleting it is the developer's call.
        const drop = io.ask ? !/^n/i.test((await io.ask(`Delete the branch ${p.branch}, here and on GitHub? [Y/n] `)).trim()) : false
        const b = putBack(project, p, drop)
        io.say(`${b.ok ? `Back on ${p.start} with your edit as it was${drop ? "" : `; ${p.branch} is kept`}.` : b.reason}\n`)
        return b.ok ? "finished" : "stopped"
      }
    }
    if (once) return "waiting"
    await new Promise((resolve) => setTimeout(resolve, POLL_SECONDS * 1000))
  }
}

/** "Back on main, pulled 3 commits: your Button radius change and 2 others." */
export const pulledLine = (p: Pending, pulled: number) =>
  `Back on ${p.start}, ${pulled ? `pulled ${pulled} commit${pulled === 1 ? "" : "s"}: your ${p.label} change${pulled > 1 ? ` and ${pulled - 1} other${pulled === 2 ? "" : "s"}` : ""}.` : "already up to date."}`
