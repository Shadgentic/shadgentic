// The explorer's browser data: only what the dataset already authorizes for this audience, and
// only what exploration needs (configuration, token sets, components, code bindings).

import type { ExplorerInput } from "@shadgentic/explorer"

import type { DocsDataset } from "./types"

export function explorerInput(dataset: DocsDataset): ExplorerInput | null {
  if (!dataset.configuration || dataset.tokenSets.length === 0) return null
  const slim = <T extends { id: string; document: object }>(d: T) => ({ id: d.id, document: d.document })
  return {
    configuration: slim(dataset.configuration),
    tokenSets: dataset.tokenSets.map(slim),
    components: dataset.components.map(slim),
    bindings: dataset.bindings.filter((b) => b.kind === "binding.code").map((b) => ({ id: b.id, kind: b.kind, document: b.document })),
  } as ExplorerInput
}
