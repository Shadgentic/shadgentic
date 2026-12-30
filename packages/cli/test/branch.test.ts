// shadgentic propose, the developer's own pull request: the change in its final form on its own branch,
// pushed with the developer's git; after the merge, back on main and pulled. Nothing of theirs is lost.
// A temporary repository with a bare origin stands in for GitHub.

import { execFileSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { adoptData } from "../scripts/adopt-data.ts"
import { branchName, commitChange, finalForm, finish, follow, preflight, pulledLine, putBack, readPending, savePending, type Pending } from "../src/branch.ts"
import { check, init, makeTemplate, type AdoptData } from "../src/index.ts"
import { componentChanges, proposalFor, stylesheetChanges } from "../src/propose.ts"
import { announceRejections, statusText, unannounced, type RequestItem } from "../src/status.ts"

const reference = new URL("../../specification", import.meta.url).pathname
let data: AdoptData
let template: string
beforeAll(async () => {
  data = await adoptData()
  template = mkdtempSync(join(tmpdir(), "sg-template-"))
  makeTemplate(reference, template)
})

// Only the last newline goes: `git status --porcelain` lines start with a space.
const run = (cwd: string, ...a: string[]) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: "pipe" }).replace(/\n$/, "")

/** A project with Shadgentic's Card, pushed to a bare origin; `teammate` is another clone of it (GitHub, other people). */
function setup() {
  const work = mkdtempSync(join(tmpdir(), "sg-branch-"))
  const origin = join(work, "origin.git")
  run(work, "init", "-q", "--bare", "-b", "main", origin)
  const project = join(work, "app")
  init({ template, target: project, name: "app", cliVersion: "0.1.0" })
  writeFileSync(join(project, "components.json"), JSON.stringify({ style: "base-nova", aliases: { ui: "@/components/ui", utils: "@/lib/utils" } }))
  const ui = join(project, "src/components/ui")
  mkdirSync(ui, { recursive: true })
  writeFileSync(join(ui, "card.tsx"), data.styles["base-nova"]!.card!.shadgentic)
  writeFileSync(join(project, "src/page.tsx"), "export default function Page() {}\n")
  const git = (...a: string[]) => run(project, ...a)
  git("init", "-q", "-b", "main")
  git("config", "user.name", "Ada")
  git("config", "user.email", "ada@example.test")
  git("add", ".")
  git("commit", "-qm", "Set up Shadgentic")
  git("remote", "add", "origin", origin)
  git("push", "-q", "-u", "origin", "main")
  git("remote", "set-head", "origin", "main")
  const teammate = join(work, "teammate")
  run(work, "clone", "-q", origin, teammate)
  run(teammate, "config", "user.name", "Bo")
  run(teammate, "config", "user.email", "bo@example.test")
  return { project, origin, teammate, git, card: join(ui, "card.tsx") }
}

/** The developer's edit (rounded-full on the Card), proposed: the final form committed and pushed. */
function propose(s: ReturnType<typeof setup>) {
  writeFileSync(s.card, data.styles["base-nova"]!.card!.shadgentic.replace("overflow-hidden rounded-card-radius bg-card-bg", "overflow-hidden rounded-full bg-card-bg"))
  expect(preflight(s.project)).toBeUndefined()
  const found = componentChanges(s.project, data).proposals
  expect(found.map((p) => [p.component, p.token, p.to])).toEqual([["card", "sg.token.component.card.radius", "sg.token.base.radius.full"]])
  const r = proposalFor(s.project, found.map((p) => ({ token: p.token, alias: p.to })), { title: "Card: radius", why: "Pill shaped cards" })
  if (!r.ok) throw new Error(r.errors.join("; "))
  const final = finalForm(s.project, r.proposal, [])
  if (!final.ok) throw new Error(final.reason)
  const branch = branchName(s.project, "Card: radius", r.proposal.id)
  const c = commitChange(s.project, { branch, files: final.files, message: "tokens: Card: radius", data })
  if (!c.ok) throw new Error(c.reason)
  const pending: Pending = { start: c.start, branch, id: r.proposal.id, label: "Card radius", originals: c.originals, left: c.left }
  savePending(s.project, pending)
  return { pending, files: final.files, head: c.head }
}

/** GitHub merges the pull request (a merge commit), after two teammates' commits on main. */
function merge(s: ReturnType<typeof setup>, branch: string) {
  const t = (...a: string[]) => run(s.teammate, ...a)
  t("pull", "-q")
  for (const n of [1, 2]) {
    writeFileSync(join(s.teammate, `notes-${n}.md`), `${n}\n`)
    t("add", ".")
    t("commit", "-qm", `Teammate change ${n}`)
  }
  t("fetch", "-q", "origin", branch)
  t("merge", "-q", "--no-ff", "-m", "Merge pull request #1", "FETCH_HEAD")
  t("push", "-q", "origin", "main")
}

describe("proposing from code", { timeout: 120_000 }, () => {
  it("commits the change in its final form on its own branch, pushes it, and after the merge goes back to main and pulls", () => {
    const s = setup()
    // Work that isn't part of the change: an edited file and a new one.
    writeFileSync(join(s.project, "src/page.tsx"), "export default function Page() { return null }\n")
    writeFileSync(join(s.project, "notes.txt"), "mine\n")
    const { pending, files, head } = propose(s)
    expect(pending.branch).toBe("shadgentic/card-radius")

    // On its branch, pushed: the commit holds exactly the files Studio would write.
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe("shadgentic/card-radius")
    expect(run(s.origin, "rev-parse", "refs/heads/shadgentic/card-radius")).toBe(head)
    expect(s.git("show", "--name-only", "--format=", "HEAD").split("\n").sort()).toEqual(files.map((f) => f.path).sort())
    expect(files.map((f) => f.path)).toEqual(expect.arrayContaining(["styles/shadgentic.css", "design-system/evidence/figma/agreed-values.json"]))
    // The Card is back on its token class, which now follows radius full: the app looks the same, and checks clean.
    expect(readFileSync(s.card, "utf8")).toBe(data.styles["base-nova"]!.card!.shadgentic)
    expect(readFileSync(join(s.project, "styles/shadgentic.css"), "utf8")).toMatch(/--sg-card-radius: var\(--(base-)?radius-full\);/)
    expect(check(s.project).ok).toBe(true)
    expect(componentChanges(s.project, data).proposals).toEqual([])
    expect(stylesheetChanges(s.project).proposals).toEqual([])
    // Everything else as it was.
    expect(s.git("status", "--porcelain")).toBe(" M src/page.tsx\n?? notes.txt")
    // One proposal at a time.
    expect(preflight(s.project)).toContain("Your last proposal (Card radius) isn't finished yet")

    merge(s, pending.branch)
    const f = finish(s.project, readPending(s.project)!)
    expect(f).toEqual({ ok: true, pulled: 3 })
    expect(pulledLine(pending, 3)).toBe("Back on main, pulled 3 commits: your Card radius change and 2 others.")
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe("main")
    expect(s.git("rev-parse", "HEAD")).toBe(run(s.origin, "rev-parse", "refs/heads/main"))
    expect(s.git("branch", "--list", "shadgentic/*")).toBe("")
    expect(readPending(s.project)).toBeUndefined()
    expect(s.git("status", "--porcelain")).toBe(" M src/page.tsx\n?? notes.txt")
    expect(existsSync(join(s.project, "notes-2.md"))).toBe(true)
    expect(readFileSync(s.card, "utf8")).toBe(data.styles["base-nova"]!.card!.shadgentic)
    expect(check(s.project).ok).toBe(true)
  })

  it("refuses to start where the pull request would carry anything else", () => {
    const s = setup()
    const head = s.git("rev-parse", "HEAD")
    s.git("switch", "-q", "--detach", head)
    expect(preflight(s.project)).toContain("You're not on a branch")
    s.git("switch", "-q", "main")

    writeFileSync(join(s.project, "design-system/contracts/README.md"), "edited\n")
    expect(preflight(s.project)).toContain("design-system/ has changes that aren't committed")
    s.git("checkout", "-q", "--", "design-system")
    s.git("clean", "-qfd", "design-system")

    s.git("commit", "-q", "--allow-empty", "-m", "Not pushed")
    expect(preflight(s.project)).toBe("main has 1 commit(s) that aren't on origin/main yet, and the pull request would carry them. Push them first: git push")
    s.git("reset", "-q", "--hard", head)

    writeFileSync(join(s.teammate, "x.md"), "x\n")
    run(s.teammate, "add", ".")
    run(s.teammate, "commit", "-qm", "Teammate")
    run(s.teammate, "push", "-q", "origin", "main")
    expect(preflight(s.project)).toContain("main has 1 new commit(s). Get them first: git pull")
    s.git("pull", "-q", "--ff-only")
    expect(preflight(s.project)).toBeUndefined()

    // A stylesheet edit that isn't proposed would be lost: refused.
    const sheet = join(s.project, "styles/shadgentic.css")
    writeFileSync(sheet, readFileSync(sheet, "utf8").replace("--base-font-size-lg: 1.125rem;", "--base-font-size-lg: 1.25rem;"))
    writeFileSync(s.card, data.styles["base-nova"]!.card!.shadgentic.replace("overflow-hidden rounded-card-radius bg-card-bg", "overflow-hidden rounded-full bg-card-bg"))
    const found = componentChanges(s.project, data).proposals
    const r = proposalFor(s.project, found.map((p) => ({ token: p.token, alias: p.to })), { title: "Card: radius", why: "Pill shaped cards" })
    if (!r.ok) throw new Error(r.errors.join("; "))
    expect(finalForm(s.project, r.proposal, [])).toEqual({ ok: false, reason: expect.stringContaining("styles/shadgentic.css has edits besides the ones you're proposing") })

    const lone = mkdtempSync(join(tmpdir(), "sg-lone-"))
    run(lone, "init", "-q", "-b", "main")
    expect(preflight(lone)).toContain("no origin remote")
  })

  it("puts the edit back when it isn't approved, and stops with what to do when git can't switch cleanly", () => {
    const s = setup()
    const { pending } = propose(s)
    expect(putBack(s.project, pending, true)).toEqual({ ok: true })
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe("main")
    expect(readFileSync(s.card, "utf8")).toContain("rounded-full bg-card-bg")
    expect(s.git("status", "--porcelain")).toBe(" M src/components/ui/card.tsx")
    expect(s.git("branch", "--list", "shadgentic/*")).toBe("")
    expect(run(s.origin, "branch", "--list", "shadgentic/*")).toBe("")
    expect(readPending(s.project)).toBeUndefined()

    // Proposed again; meanwhile the developer edits the stylesheet on the branch: git can't switch, so nothing moves.
    const again = propose(s)
    const sheet = join(s.project, "styles/shadgentic.css")
    writeFileSync(sheet, `${readFileSync(sheet, "utf8")}/* mine */\n`)
    merge(s, again.pending.branch)
    const f = finish(s.project, again.pending)
    expect(f).toEqual({ ok: false, reason: expect.stringContaining("Couldn't switch back to main") })
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe(again.pending.branch)
    expect(readFileSync(sheet, "utf8")).toContain("/* mine */")
    expect(readPending(s.project)).toEqual(again.pending)
    expect(putBack(s.project, again.pending, false)).toEqual({ ok: false, reason: expect.stringContaining("Couldn't switch back to main") })
  })
})

describe("the developer's commit hooks", { timeout: 120_000 }, () => {
  /** The final form, committed with a pre-commit hook in place: what commitChange answers. */
  function withHook(script: string) {
    const s = setup()
    const hook = join(s.project, ".git/hooks/pre-commit")
    writeFileSync(hook, `#!/bin/sh\n${script}\n`)
    chmodSync(hook, 0o755)
    writeFileSync(s.card, data.styles["base-nova"]!.card!.shadgentic.replace("overflow-hidden rounded-card-radius bg-card-bg", "overflow-hidden rounded-full bg-card-bg"))
    const found = componentChanges(s.project, data).proposals
    const r = proposalFor(s.project, found.map((p) => ({ token: p.token, alias: p.to })), { title: "Card: radius", why: "Pill shaped cards" })
    if (!r.ok) throw new Error(r.errors.join("; "))
    const final = finalForm(s.project, r.proposal, [])
    if (!final.ok) throw new Error(final.reason)
    const c = commitChange(s.project, { branch: "shadgentic/card-radius", files: final.files, message: "tokens: Card: radius", data })
    return { s, c }
  }
  /** Nothing pushed, the branch gone, and the developer back on main with their edit, as before proposing. */
  function untouched(s: ReturnType<typeof setup>) {
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe("main")
    expect(s.git("branch", "--list", "shadgentic/*")).toBe("")
    expect(run(s.origin, "branch", "--list", "shadgentic/*")).toBe("")
    expect(s.git("status", "--porcelain")).toBe(" M src/components/ui/card.tsx")
    expect(readFileSync(s.card, "utf8")).toContain("rounded-full bg-card-bg")
  }

  it("run, and a hook that changes a file Studio checks stops the proposal before anything is pushed", () => {
    // A formatter: rewrites the stylesheet and stages it.
    const { s, c } = withHook('printf "\\n" >> styles/shadgentic.css && git add styles/shadgentic.css')
    expect(c).toEqual({ ok: false, reason: expect.stringContaining("Your commit hook (pre-commit) changed styles/shadgentic.css when committing.") })
    expect(c.ok ? "" : c.reason).toContain("Studio checks these files byte for byte against what it writes")
    expect(c.ok ? "" : c.reason).toContain("Leave design-system/ and styles/shadgentic.css out of your formatter (for Prettier, list them in .prettierignore)")
    untouched(s)
  })

  it("run, and a hook that refuses the commit stops the proposal with what it said", () => {
    const { s, c } = withHook('echo "policy: no commits on Fridays" >&2; exit 1')
    expect(c).toEqual({ ok: false, reason: "Your commit hook (pre-commit) refused the commit:\npolicy: no commits on Fridays" })
    untouched(s)
  })

  it("run, and a hook that passes lets the change through", () => {
    const { s, c } = withHook("exit 0")
    expect(c.ok).toBe(true)
    expect(run(s.origin, "branch", "--list", "shadgentic/*")).toBe("  shadgentic/card-radius")
  })
})

describe("following the request in Studio", { timeout: 120_000 }, () => {
  // Studio's answers, one per call.
  let answers: object[] = []
  let server: Server
  beforeAll(async () => {
    server = createServer((req, res) => {
      res.setHeader("content-type", "application/json")
      // One connection per answer: a kept-alive socket the server closes after its idle timeout (5 s)
      // can be reused by the next fetch in a slow test and fail it, which is the test's timing, not the CLI.
      res.setHeader("connection", "close")
      res.end(JSON.stringify(answers.shift() ?? { error: "no answer" }))
    })
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
    const address = server.address() as { port: number }
    process.env.SHADGENTIC_STUDIO = `http://127.0.0.1:${address.port}`
    // The rejections already shown are remembered in the home directory: a throwaway one here.
    vi.stubEnv("HOME", mkdtempSync(join(tmpdir(), "sg-home-")))
  })
  afterAll(() => {
    server.close()
    delete process.env.SHADGENTIC_STUDIO
    vi.unstubAllEnvs()
  })

  it("says when it's approved and merged, then goes back and pulls", async () => {
    const s = setup()
    const { pending } = propose(s)
    merge(s, pending.branch)
    answers = [{ state: "committed", approvedBy: "Mat", merged: true, pullRequest: { url: "https://github.com/acme/app/pull/1", number: 1 } }]
    let out = ""
    expect(await follow(s.project, pending, "code", { say: (t) => (out += t) })).toBe("finished")
    expect(out).toBe("✓ Approved in Studio by Mat\n✓ Merged\nBack on main, pulled 3 commits: your Card radius change and 2 others.\n")
  })

  it("not approved: offers to delete the branch and puts the edit back", async () => {
    const s = setup()
    const { pending } = propose(s)
    answers = [{ state: "rejected", rejectedBy: "Mat", reason: "Cards stay square.", merged: false }]
    let out = ""
    const asked: string[] = []
    const r = await follow(s.project, pending, "code", { say: (t) => (out += t), ask: async (q) => (asked.push(q), "") })
    expect(r).toBe("finished")
    expect(asked).toEqual(["Delete the branch shadgentic/card-radius, here and on GitHub? [Y/n] "])
    expect(out).toBe("✗ Rejected in Studio by Mat: “Cards stay square.”\nBack on main with your edit as it was.\n")
    expect(readFileSync(s.card, "utf8")).toContain("rounded-full bg-card-bg")
    expect(run(s.origin, "branch", "--list", "shadgentic/*")).toBe("")

    // A later run only looks: still waiting is left alone.
    const next = propose(s)
    answers = [{ state: "submitted", merged: false }]
    expect(await follow(s.project, next.pending, "code", { say: () => {} }, true)).toBe("waiting")
    expect(s.git("symbolic-ref", "--short", "HEAD")).toBe(next.pending.branch)
  })
})

describe("your requests in Studio", () => {
  const at = "2026-12-30T12:00:00.000Z"
  const item = (over: Partial<RequestItem>): RequestItem => ({ id: "a".repeat(64), url: "https://acme.shadgentic.com/proposals/aaa", title: "Tighter display text", tokens: "line height 5xl", from: "code", sentBy: "dana", sentAt: at, state: "submitted", ...over })

  it("says where each request is, with the reviewer's message when rejected", () => {
    const text = statusText(
      {
        designSystem: "Acme",
        requests: [
          item({ state: "rejected", rejected: { by: "Mat", at, reason: "There isn't enough reason to change that token." } }),
          item({ title: "Softer cards", tokens: "card radius", from: "figma", state: "committed", approved: { by: "Mat", at }, merged: at }),
          item({ title: "line height 5xl", state: "approved", approved: { by: "Mat", at } }),
          item({ state: "submitted" }),
          item({ state: "stale", outdated: { at, reason: "Someone changed these tokens first" } }),
          item({ state: "rejected", rejected: { by: "github", at, reason: "the pull request was closed without merging" } }),
        ],
      },
      false,
    )
    expect(text).toBe(
      [
        "Your requests in Acme",
        "",
        "✗ Rejected by Mat · Dec 30, 2026",
        "  Tighter display text (line height 5xl) · from code",
        "  “There isn't enough reason to change that token.”",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
        "✓ Merged · approved by Mat on Dec 30, 2026",
        "  Softer cards (card radius) · from Figma",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
        "✓ Approved by Mat on Dec 30, 2026 · waiting for the merge in GitHub",
        "  line height 5xl · from code",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
        "… Waiting for review · sent Dec 30, 2026",
        "  Tighter display text (line height 5xl) · from code",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
        "! Out of date · Dec 30, 2026",
        "  Tighter display text (line height 5xl) · from code",
        "  Someone changed these tokens first",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
        "✗ Closed in GitHub without merging · Dec 30, 2026",
        "  Tighter display text (line height 5xl) · from code",
        "  https://acme.shadgentic.com/proposals/aaa",
        "",
      ].join("\n"),
    )
    expect(statusText({ requests: [item({})] }, true)).toContain("· from code, by dana")
    expect(statusText({ requests: [] }, false)).toBe("No requests of yours yet. Everyone's: npx shadgentic status --all\n")
  })

  it("tells you once about a rejection since, from Studio", async () => {
    const recent = new Date(Date.now() - 86400_000).toISOString()
    const fresh = item({ id: "b".repeat(64), state: "rejected", rejected: { by: "Mat", at: recent, reason: "Not now." } })
    expect(unannounced([fresh, item({ id: "c".repeat(64), state: "rejected", rejected: { by: "Mat", at: "2026-01-01T00:00:00Z" } })], [], Date.parse(recent) + 1000)).toEqual([fresh])
    expect(unannounced([fresh], ["b".repeat(64)])).toEqual([])
    vi.stubEnv("HOME", mkdtempSync(join(tmpdir(), "sg-home-")))
    const server = createServer((_req, res) => res.end(JSON.stringify({ requests: [fresh] })))
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
    vi.stubEnv("SHADGENTIC_STUDIO", `http://127.0.0.1:${(server.address() as { port: number }).port}`)
    try {
      let out = ""
      await announceRejections("code", (t) => (out += t))
      expect(out).toContain("✗ Rejected by Mat")
      expect(out).toContain("“Not now.”")
      out = ""
      await announceRejections("code", (t) => (out += t))
      expect(out).toBe("")
    } finally {
      server.close()
      vi.unstubAllEnvs()
    }
  })
})
