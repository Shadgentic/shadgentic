// Aggregate Quality Checks gate (ADR S5-49). Succeeds only if every mandatory job succeeded:
// failed, cancelled, skipped or missing jobs fail the gate.
//   NEEDS='${{ toJSON(needs) }}' node tools/ci/aggregate.mts <job> [<job> ...]
//   NEEDS=… node tools/ci/aggregate.mts --level <docs|app|full>   mandatory jobs of that verification
//   level (tools/ci/classify.mts); the jobs it does not require must be skipped, never failed.

export type Needs = Record<string, { result?: string } | undefined>

export function gateFailures(needs: Needs, required: readonly string[]): string[] {
  const failures: string[] = []
  if (!required.length) failures.push("no mandatory jobs were declared")
  for (const job of required) {
    const result = needs[job]?.result
    if (result !== "success") failures.push(`${job}: ${result ?? "missing"}`)
  }
  for (const job of Object.keys(needs)) if (!required.includes(job)) failures.push(`${job}: not declared as mandatory`)
  return failures
}

/** Mandatory jobs per verification level. `classify` is mandatory at every level. */
export const LEVEL_JOBS: Record<string, readonly string[]> = {
  docs: ["classify", "static"],
  app: ["classify", "static", "tests"],
  main: ["classify", "static", "tests"],
  full: ["classify", "static", "tests", "specification-tests", "specification-coverage", "specification", "documentation", "browser"],
}

/** The level gate: the level's mandatory jobs succeeded, every other job was skipped. Unknown levels fail. */
export function levelFailures(needs: Needs, level: string): string[] {
  const required = Object.hasOwn(LEVEL_JOBS, level) ? LEVEL_JOBS[level]! : undefined
  if (!required) return [`unknown verification level "${level}"`]
  const failures = gateFailures(Object.fromEntries(Object.entries(needs).filter(([j]) => required.includes(j))), required)
  for (const [job, n] of Object.entries(needs)) if (!required.includes(job) && n?.result !== "skipped") failures.push(`${job}: ${n?.result ?? "missing"} (not part of level ${level}; must be skipped)`)
  return failures
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let needs: Needs
  try {
    needs = JSON.parse(process.env.NEEDS ?? "")
  } catch {
    process.stderr.write("NEEDS is missing or not JSON\n")
    process.exit(1)
  }
  const args = process.argv.slice(2)
  const level = args[0] === "--level" ? (args[1] ?? "") : undefined
  const failures = level === undefined ? gateFailures(needs, args) : levelFailures(needs, level)
  const count = level === undefined ? args.length : (LEVEL_JOBS[level]?.length ?? 0)
  for (const f of failures) process.stderr.write(`${f}\n`)
  process.stdout.write(failures.length ? `Quality Checks failed: ${failures.length} mandatory job(s) did not succeed\n` : `Quality Checks passed: ${count} mandatory jobs succeeded${level ? ` (level ${level})` : ""}\n`)
  process.exit(failures.length ? 1 : 0)
}
