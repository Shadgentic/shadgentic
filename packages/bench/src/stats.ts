// Summary statistics over repeated measurements. p95 uses the nearest-rank method.

export interface Summary {
  runs: number
  median: number
  p95: number
  min: number
  max: number
}

export function summarize(values: readonly number[]): Summary {
  if (!values.length) throw new Error("no measurements")
  const s = [...values].sort((a, b) => a - b)
  const rank = (p: number) => s[Math.max(0, Math.ceil(p * s.length) - 1)]!
  const mid = s.length / 2
  const median = s.length % 2 ? s[Math.floor(mid)]! : (s[mid - 1]! + s[mid]!) / 2
  const round = (n: number) => Math.round(n * 10) / 10
  return { runs: s.length, median: round(median), p95: round(rank(0.95)), min: round(s[0]!), max: round(s.at(-1)!) }
}
