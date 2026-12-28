# @shadgentic/specification

The canonical, versioned Shadgentic design system specification. Once approved,
contracts in this package are the source of truth; `globals.css`, Figma variables and
Figma components are implementations that must conform to them (ADR 0001).

License: `LicenseRef-Shadgentic` (DRAFT, see
[`LICENSES/LicenseRef-Shadgentic.txt`](../../LICENSES/LicenseRef-Shadgentic.txt)).
Not approved for public distribution. Upstream-derived material keeps its upstream
license.

Layout:

```text
contracts/                 validated by `pnpm contracts:validate --require-documents`
  configurations/          configuration axes and named configurations
  tokens/                  token sets, one per Figma collection
  components/              component contracts (Button)
bindings/                  implementation bindings, validated with the contracts
  figma/                   PRIVATE Figma binding (identifiers under `private` only)
  code/                    globals.css binding
evidence/figma/            PRIVATE Figma variable and Button component snapshots, bootstrap record, usage audits
evidence/corrections/      results of reviewed token corrections
upstream.lock.json         upstream verification lock (Step 3a)
src/, scripts/, test/      bootstrap importer, parity report, tests
reports/                   generated reports (not committed)
```

Commands:

- `pnpm tokens:bootstrap-check`: the importer still reproduces the recorded bootstrap.
- `pnpm tokens:report`: resolution, parity, discrepancies, configuration evidence, licensing
  and impact. Fails when a `verified` claim lacks evidence.
- `pnpm --filter @shadgentic/specification import:figma --write`: first bootstrap only; refuses
  to overwrite existing contracts. `--record` re-records the bootstrap digest for a new
  snapshot without touching contracts (ADR S3-15, S4-13).
- `pnpm button:report`: static Button code parity (Tailwind compilation of the pinned
  upstream `button.tsx`). Static evidence only; not rendering or accessibility conformance.
- `pnpm button:figma`: Figma Button parity over all 576 variants, Step 0 findings, proposed
  Figma corrections (`reports/figma-corrections.json`, never applied) and token-to-Button impact.
- `pnpm button:slice [--variant] [--size] [--state] [--mode] [--dir] [--icon-start] [--icon-end] [--json]`:
  one state end to end: contract binding, canonical value, Figma variant and code, with statuses.
- `scripts/migrations/`: one-off, reviewed contract migrations (Steps 4a to 4c). Never run in CI.
