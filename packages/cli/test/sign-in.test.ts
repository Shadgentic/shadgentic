// `shadgentic login` signs in through the browser: it prints the page and the code, waits while
// Studio says the sign-in is pending, and saves the access once it's allowed (never before).

import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { signIn } from "../src/propose.ts"

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

afterEach(() => vi.unstubAllGlobals())

describe("shadgentic login", () => {
  it("waits while the sign-in is pending, then saves the access", async () => {
    const home = mkdtempSync(join(tmpdir(), "sg-home-"))
    vi.stubEnv("HOME", home)
    vi.stubEnv("SHADGENTIC_STUDIO", "http://127.0.0.1:1")
    const replies = [
      answer(200, { id: "i", secret: "s", code: "BCDF-GHJK", url: "https://elsewhere.test/connect?id=i", interval: 0, expiresIn: 60 }),
      answer(202, { pending: true }),
      answer(200, { token: "sgp_allowed" }),
    ]
    vi.stubGlobal("fetch", vi.fn(async () => replies.shift()!))
    const said: string[] = []
    expect(await signIn((t) => said.push(t))).toEqual({ ok: true, studio: "http://127.0.0.1:1" })
    expect(said.join("")).toContain("BCDF-GHJK")
    expect(JSON.parse(readFileSync(join(home, ".shadgentic", "credentials.json"), "utf8"))).toEqual({ code: "sgp_allowed" })
  })

  it("saves nothing when the sign-in is cancelled", async () => {
    const home = mkdtempSync(join(tmpdir(), "sg-home-"))
    vi.stubEnv("HOME", home)
    vi.stubEnv("SHADGENTIC_STUDIO", "http://127.0.0.1:1")
    const replies = [answer(200, { id: "i", secret: "s", code: "BCDF-GHJK", url: "https://elsewhere.test/connect?id=i", interval: 0, expiresIn: 60 }), answer(403, { error: "The sign-in was cancelled in Studio." })]
    vi.stubGlobal("fetch", vi.fn(async () => replies.shift()!))
    expect(await signIn(() => {})).toEqual({ ok: false, reason: "The sign-in was cancelled in Studio." })
    expect(() => readFileSync(join(home, ".shadgentic", "credentials.json"))).toThrow()
  })
})
