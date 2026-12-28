// Duration-weighted CI shards (docs/benchmarks/ci-remediation-6f5b.md). Vitest's native sharding
// splits the files hashed by path into equal counts, which put the heaviest files in one shard. This
// assigns them by weight instead: the longest first, each to the lightest shard (ties: the lower
// shard, then the path), from the committed normalized durations in shard-weights.json. A file
// missing from the table weighs the table's median, so new files are always assigned. Every shard
// computes the same assignment from the same discovered files; the CI shard-coverage job proves
// their union is the suite, each test once.
import { relative } from "node:path"
import { BaseSequencer, type TestSpecification } from "vitest/node"
import WEIGHTS from "./shard-weights.json" with { type: "json" }

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2
}

/** The 1-based shard of each path, for `count` shards. */
export function assignShards(paths: readonly string[], count: number, weights: Readonly<Record<string, number>> = WEIGHTS): Map<string, number> {
  const fallback = median(Object.values(weights))
  const load = Array<number>(count).fill(0)
  const out = new Map<string, number>()
  const weightOf = (p: string) => weights[p] ?? fallback
  for (const p of [...paths].sort((a, b) => weightOf(b) - weightOf(a) || (a < b ? -1 : a > b ? 1 : 0))) {
    const i = load.indexOf(Math.min(...load))
    load[i]! += weightOf(p)
    out.set(p, i + 1)
  }
  return out
}

export default class WeightedSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
    const { root, shard } = this.ctx.config
    if (!shard) return files
    const path = (f: TestSpecification) => relative(root, f.moduleId).split("\\").join("/")
    const assigned = assignShards(files.map(path), shard.count)
    return files.filter((f) => assigned.get(path(f)) === shard.index)
  }
}
