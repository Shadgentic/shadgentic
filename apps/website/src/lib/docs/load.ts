// The only reader of generated documentation data. Fails closed: a missing, partial, foreign
// or wrong-audience dataset stops the build instead of rendering anything. Freshness against
// the contracts is verified by `@shadgentic/docs check`, which the build runs first.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { resolveAudience } from "./audience"
import type { Audience, DocsDataset, LoadedDocs, Manifest } from "./types"

const GENERATOR = "@shadgentic/docs"

/** Each audience has its own directory; a public read can never reach internal output. */
export function datasetDirectory(root: string, audience: Audience): string {
  return join(root, "packages/docs/generated", audience)
}

export function readDataset(directory: string, audience: Audience): LoadedDocs {
  const read = (name: string) => {
    try {
      return JSON.parse(readFileSync(join(directory, name), "utf8"))
    } catch {
      throw new Error(`Documentation ${name} for audience "${audience}" is missing or unreadable in ${directory}; run the docs generator.`)
    }
  }
  const dataset = read("dataset.json") as DocsDataset
  const manifest = read("manifest.json") as Manifest
  const errors: string[] = []
  if (dataset.audience !== audience || manifest.audience !== audience) errors.push(`dataset is for audience "${dataset.audience}"/"${manifest.audience}", expected "${audience}"`)
  if (dataset.datasetVersion !== "3") errors.push(`dataset version "${dataset.datasetVersion}" is not supported`)
  if (dataset.generator?.name !== GENERATOR || manifest.generator?.name !== GENERATOR) errors.push("dataset was not produced by the documentation generator")
  if (audience === "public" && (dataset.notices.length > 0 || "internal" in manifest)) errors.push("public dataset contains internal data")
  const ids = [dataset.configuration, ...dataset.tokenSets, ...dataset.components, ...(dataset.patterns ?? []), ...dataset.bindings].filter(Boolean).map((d) => d!.id).sort()
  const listed = manifest.documents.map((d) => d.id).sort()
  if (JSON.stringify(ids) !== JSON.stringify(listed)) errors.push("dataset and manifest list different documents (stale or partial output)")
  if (errors.length) throw new Error(`Refusing documentation data: ${errors.join("; ")}.`)
  return { audience, dataset, manifest }
}

export async function loadDocs(): Promise<LoadedDocs> {
  "use cache"
  const audience = resolveAudience(process.env)
  // Not traced into the build output, so no generated dataset (of any audience) ships with it.
  return readDataset(datasetDirectory(join(/* turbopackIgnore: true */ process.cwd(), "../.."), audience), audience)
}
