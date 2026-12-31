import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { downloadPlugin, PLUGIN_FILES, pluginSteps } from "../src/plugin.ts"
import { unzip, zip } from "../src/zip.ts"

const files = [
  { name: "Shadgentic/manifest.json", data: Buffer.from('{ "name": "Shadgentic" }\n') },
  { name: "Shadgentic/dist/code.js", data: Buffer.from("figma.showUI(__html__)\n".repeat(500)) },
  { name: "Shadgentic/dist/ui.html", data: Buffer.from("<p>Ünïcode · ✓</p>\n") },
]

describe("the plugin's zip", () => {
  it("reads back what it wrote, and any zip tool reads it too", () => {
    const z = zip(files)
    expect([...unzip(z)].map(([name, data]) => [name, data.toString()])).toEqual(files.map((f) => [f.name, f.data.toString()]))
    expect(() => unzip(Buffer.from("not a zip"))).toThrow("not a zip archive")
    const damaged = Buffer.from(z)
    // A byte of the first file's compressed data (after the 30-byte header and its name).
    damaged[30 + files[0]!.name.length + 2] = damaged[30 + files[0]!.name.length + 2]! ^ 0xff
    expect(() => unzip(damaged)).toThrow()
    // The archive a designer unzips by double-clicking: checked with the system's unzip where there is one.
    const at = join(mkdtempSync(join(tmpdir(), "sg-zip-")), "plugin.zip")
    writeFileSync(at, z)
    const listed = spawnSync("unzip", ["-Z1", at], { encoding: "utf8" })
    if (!listed.error) expect(listed.stdout.trim().split("\n")).toEqual(files.map((f) => f.name))
    const tested = spawnSync("unzip", ["-tq", at], { encoding: "utf8" })
    if (!tested.error) expect(tested.status).toBe(0)
  })
})

describe("shadgentic plugin", () => {
  it("puts the plugin from Studio in a folder, and says how to import it; only the plugin's own files", async () => {
    let body = zip([...files, { name: "Shadgentic/../../elsewhere.txt", data: Buffer.from("no") }])
    let status = 200
    const server = createServer((req, res) => {
      if (req.url !== "/api/plugin/download") return void res.writeHead(404).end()
      res.writeHead(status, { "content-type": "application/zip", "x-shadgentic-plugin-version": "0.4.13" }).end(body)
    })
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
    const studio = `http://127.0.0.1:${(server.address() as { port: number }).port}`
    try {
      const folder = join(mkdtempSync(join(tmpdir(), "sg-plugin-")), "Figma plugin")
      expect(await downloadPlugin(studio, folder)).toEqual({ ok: true, version: "0.4.13" })
      for (const f of PLUGIN_FILES) expect(readFileSync(join(folder, f), "utf8")).toBe(files.find((x) => x.name === `Shadgentic/${f}`)!.data.toString())
      expect(pluginSteps(folder, "0.4.13")).toContain("Import plugin from manifest…")
      // Again: the files are replaced (an update).
      body = zip(files.map((f) => (f.name.endsWith("ui.html") ? { ...f, data: Buffer.from("<p>new</p>") } : f)))
      expect(await downloadPlugin(studio, folder)).toMatchObject({ ok: true })
      expect(readFileSync(join(folder, "dist/ui.html"), "utf8")).toBe("<p>new</p>")
      body = zip(files.slice(0, 2))
      expect(await downloadPlugin(studio, folder)).toEqual({ ok: false, reason: "The download is missing dist/ui.html. Try again." })
      body = Buffer.from("<html>error page</html>")
      expect(await downloadPlugin(studio, folder)).toMatchObject({ ok: false, reason: expect.stringMatching(/^The download is damaged/) })
      status = 503
      expect(await downloadPlugin(studio, folder)).toMatchObject({ ok: false, reason: expect.stringContaining("(503)") })
      expect(await downloadPlugin(`${studio}/nowhere`, folder)).toEqual({ ok: false, reason: "This Studio doesn't offer the Figma plugin yet." })
    } finally {
      server.close()
    }
  })
})
