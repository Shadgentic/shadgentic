# @shadgentic/upstream

Development tooling for upstream verification. Licensed under MIT. Never shipped to clients.

| Command | Purpose |
| --- | --- |
| `pnpm upstream:verify` | Offline CI check of local files against `packages/specification/upstream.lock.json` |
| `pnpm --filter @shadgentic/upstream api <file>...` | Prints the extracted API (exports, cva axes, values and defaults, prop types) |
| `scripts/reproduce-shadcn.mjs` | Maintenance harness for reproducing `base-nova` registry output at a pinned upstream commit; run only in an isolated directory with upstream's pinned toolchain |
