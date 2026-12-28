// Golden regression check (ADR S6-6, S6-25).
//   golden/<component>.json  component-scoped digests: canonical contract, normalized platform
//                        binding entries, parity reports and normalized generated projections, with
//                        the formats they were recorded in. Shared metadata or other components
//                        never change them. --only a,b limits the run to those components.
//   golden/history/6a/   the Step 6a records (complete generated outputs and the 6a Button digests),
//                        kept as historical evidence and no longer checked (retired in 6b-0, after
//                        the technical equivalence in docs/specs/migration-6b-0.md).
//   node scripts/golden.ts --check | --write
// Uses the uncached path when SHADGENTIC_NO_CACHE=1 (as CI does).

import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { digest, type JsonValue } from "@shadgentic/contracts"
import { generateDocs } from "../src/index.ts"
import { root, spec, specificationInputs } from "./inputs.ts"

type Obj = Record<string, any>
const d = (v: unknown) => digest(v as JsonValue)
const file = (p: string) => JSON.parse(readFileSync(join(spec, p), "utf8")) as Obj

const { inputs, parity } = await specificationInputs("internal")
const internal = generateDocs(inputs, { audience: "internal", parity })
const pub = generateDocs(inputs, { audience: "public", parity })
if (!internal.ok || !pub.ok) throw new Error([...(internal.ok ? [] : internal.errors), ...(pub.ok ? [] : pub.errors)].join("\n"))

// Component-scoped normalization: only what belongs to one component, so other components never change it.
const ds = internal.dataset
const record = (name: string) => {
  const id = `sg.component.${name}`
  const contract = file(`contracts/components/${name}.json`)
  const bound = new Set(((contract.tokenBindings ?? []) as Obj[]).flatMap((b) => (b.token ? [b.token] : [])))
  const bindingEntry = (b: Obj) => {
    // A component with captured but unbound Figma sets has no entry in that binding (null).
    const entry = (b.components as Obj[]).find((c) => c.use?.contract === id) ?? null
    const tokens = ((b.kind === "binding.figma" ? b.variables : b.tokens) as Obj[]).filter((t) => bound.has(t.token))
    const deviations = ((b.deviations ?? []) as Obj[]).filter((x) => bound.has(x.ref))
    return { entry, tokens, deviations }
  }
  const index = ds.mappings.flatMap((m) => m.entries.filter((e) => (e.refs as string[]).some((r) => r.startsWith(`${id}#`) || bound.has(r))))
  const reports = Object.fromEntries(parity.pairs.filter((p) => p.component === id).map(({ binding }) => [binding, parity.evaluate(id, binding)]))
  return {
    component: id,
    // Record formats: a format change is an intentional, reviewed rewrite of this record.
    formats: {
      contractSchema: contract.schemaVersion,
      figmaBindingSchema: file("bindings/figma/shadgentic-library.json").schemaVersion,
      codeBindingSchema: file("bindings/code/website.json").schemaVersion,
      reports: Object.fromEntries(Object.entries(reports).map(([b, r]) => [b, (r as Obj).reportVersion])),
      dataset: ds.datasetVersion,
    },
    contract: d(contract),
    bindings: {
      code: d(bindingEntry(file("bindings/code/website.json"))),
      figma: d(bindingEntry(file("bindings/figma/shadgentic-library.json"))),
    },
    parityReports: Object.fromEntries(Object.entries(reports).map(([b, r]) => [b, d(r)])),
    projections: {
      datasetComponent: d(ds.components.find((c) => c.id === id)),
      mappingIndexEntries: d(index),
      paritySummaries: d(ds.parity.filter((p) => p.component === id)),
      contractArtifact: d(JSON.parse(internal.files[`artifacts/v1/contracts/${id}/${contract.version}.json`]!)),
      publicDataset: d(pub.dataset.components.find((c) => c.id === id) ?? null),
    },
  }
}
/** Components with a frozen, component-scoped record (Button since 6a; the rest from their onboarding PR). */
export const GOLDEN_COMPONENTS = ["button", "separator", "label", "badge", "kbd", "skeleton", "spinner", "alert", "card", "avatar", "aspect-ratio", "empty", "item", "input", "textarea", "checkbox", "switch", "radio-group", "slider", "progress", "toggle", "toggle-group", "field", "input-group", "button-group", "native-select", "input-otp", "collapsible", "accordion", "tabs", "breadcrumb", "pagination", "table", "scroll-area", "calendar", "resizable", "carousel", "tooltip", "popover", "hover-card", "dialog", "alert-dialog", "sheet", "drawer", "dropdown-menu", "context-menu", "menubar", "select", "combobox", "command", "navigation-menu", "toast", "sonner", "message", "bubble", "marker", "attachment", "trace", "code-block", "questionnaire", "message-scroller", "chart", "sidebar", "direction"]
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1]!.split(",") : GOLDEN_COMPONENTS
const records = Object.fromEntries(only.map((n) => [`${n}.json`, record(n)]))
const dir = join(root, "golden")
const errors: string[] = []
for (const [name, value] of Object.entries(records)) {
  const text = JSON.stringify(value, null, 2) + "\n"
  if (process.argv.includes("--write")) writeFileSync(join(dir, name), text)
  else {
    let expected: Obj
    try {
      expected = JSON.parse(readFileSync(join(dir, name), "utf8"))
    } catch {
      errors.push(`golden/${name} is missing`)
      continue
    }
    const flat = (o: Obj, at = ""): [string, unknown][] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v as Obj, `${at}${k}.`) : [[`${at}${k}`, v] as [string, unknown]]))
    const want = new Map(flat(expected))
    const got = new Map(flat(value))
    for (const [k, v] of want) if (got.get(k) !== v) errors.push(`golden/${name}: ${k} changed`)
    for (const k of got.keys()) if (!want.has(k)) errors.push(`golden/${name}: ${k} is new`)
  }
}
for (const e of errors) process.stderr.write(`${e}\n`)
process.stdout.write(errors.length ? `Golden regression: ${errors.length} difference(s)\n` : `Golden ${process.argv.includes("--write") ? "written" : "OK"}: component-scoped digests for ${Object.keys(records).map((n) => n.replace(/\.json$/, "")).join(", ")}\n`)
process.exit(errors.length ? 1 : 0)
