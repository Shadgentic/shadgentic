// Release blockers (tools/tracking/outstanding.json): the items the publication dry-run checks. The
// full list of outstanding items is kept outside the repository. Validates the data (CI):
//   node tools/tracking/check.mts

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const STATUSES = ["open", "in-progress", "resolved", "deferred"] as const
interface Item {
  id: string
  title: string
  status: (typeof STATUSES)[number]
  /** While unresolved, the publication dry-run refuses to produce a release candidate. */
  blocksRelease?: boolean
}

const root = fileURLToPath(new URL("../..", import.meta.url))
const dataPath = join(root, "tools/tracking/outstanding.json")
const data = JSON.parse(readFileSync(dataPath, "utf8")) as { trackingVersion: number; items: Item[] }
const errors: string[] = []
if (data.trackingVersion !== 1) errors.push("trackingVersion must be 1")
const ids = new Set<string>()
for (const [i, item] of data.items.entries()) {
  const at = `items[${i}]`
  if (!/^OI-\d{3}$/.test(item.id)) errors.push(`${at}: id must look like OI-001`)
  if (ids.has(item.id)) errors.push(`${at}: duplicate id ${item.id}`)
  ids.add(item.id)
  if (!STATUSES.includes(item.status)) errors.push(`${at}: status must be one of ${STATUSES.join(", ")}`)
  if (!item.title?.trim()) errors.push(`${at}: title is required`)
  if (item.blocksRelease !== undefined && typeof item.blocksRelease !== "boolean") errors.push(`${at}: blocksRelease must be a boolean`)
  const allowed = new Set(["id", "title", "status", "blocksRelease"])
  for (const k of Object.keys(item)) if (!allowed.has(k)) errors.push(`${at}: unknown field ${k}`)
}

for (const e of errors) process.stderr.write(`${e}\n`)
process.stdout.write(errors.length ? `${errors.length} tracking error(s)\n` : `Tracking OK: ${data.items.length} items, ${data.items.filter((i) => i.status !== "resolved").length} unresolved\n`)
process.exit(errors.length ? 1 : 0)
