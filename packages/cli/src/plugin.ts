// `shadgentic plugin`: the Figma plugin from Studio, into a folder Figma imports it from (Plugins,
// Development, Import plugin from manifest), until it is on Figma Community. Running it again
// replaces the files: Figma runs the new version the next time the plugin opens.

import { mkdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { unzip } from "./zip.ts"

/** The plugin's files, as the zip from Studio holds them (in a Shadgentic folder). */
export const PLUGIN_FILES = ["manifest.json", "dist/code.js", "dist/ui.html"] as const
export const PLUGIN_FOLDER = "Shadgentic"

export const defaultPluginFolder = () => join(homedir(), "Shadgentic", "Figma plugin")

/** Downloads the plugin from `studio` into `folder`: its version, or why not. Only the plugin's own files are written. */
export async function downloadPlugin(studio: string, folder: string, signal?: AbortSignal): Promise<{ ok: true; version: string } | { ok: false; reason: string }> {
  let res: Response
  try {
    res = await fetch(`${studio.replace(/\/$/, "")}/api/plugin/download`, { signal: signal ?? AbortSignal.timeout(60_000) })
  } catch {
    return { ok: false, reason: `Can't reach Studio at ${studio}. Check your connection and try again.` }
  }
  if (res.status === 404) return { ok: false, reason: "This Studio doesn't offer the Figma plugin yet." }
  if (!res.ok) return { ok: false, reason: `Studio couldn't send the plugin (${res.status}). Try again in a minute.` }
  let files: Map<string, Buffer>
  try {
    files = unzip(Buffer.from(await res.arrayBuffer()))
  } catch (e) {
    return { ok: false, reason: `The download is damaged (${(e as Error).message}). Try again.` }
  }
  const missing = PLUGIN_FILES.filter((f) => !files.has(`${PLUGIN_FOLDER}/${f}`))
  if (missing.length) return { ok: false, reason: `The download is missing ${missing.join(", ")}. Try again.` }
  for (const f of PLUGIN_FILES) {
    mkdirSync(dirname(join(folder, f)), { recursive: true })
    writeFileSync(join(folder, f), files.get(`${PLUGIN_FOLDER}/${f}`)!)
  }
  return { ok: true, version: res.headers.get("x-shadgentic-plugin-version") ?? "" }
}

/** What to do next, for someone who may never have imported a development plugin. */
export const pluginSteps = (folder: string, version: string) =>
  [
    `Shadgentic plugin${version ? ` ${version}` : ""} saved in ${folder}`,
    "",
    "First time: in the Figma desktop app, choose Plugins, then Development, then Import plugin from manifest…, and pick manifest.json in that folder.",
    "Imported before: that's all. Figma runs the new version the next time you open the plugin.",
    "",
  ].join("\n")
