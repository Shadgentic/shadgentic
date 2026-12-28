# @shadgentic/validation

Structural and semantic validation for Shadgentic contracts. Licensed under MIT
([`LICENSES/MIT.txt`](../../LICENSES/MIT.txt)).

Configuration resolution comes from `@shadgentic/tokens`, so validation and evaluation use
one implementation.

The core (`src/`, except `src/cli/`) is pure: it takes in-memory documents and returns a
report, with no file system, network or browser access. The website, Studio, CLI, Figma
plugin and agents can all reuse it.

```ts
import { validateDocuments } from "@shadgentic/validation"

const report = validateDocuments([{ path: "tokens.json", content }])
```

```sh
pnpm --filter @shadgentic/validation validate <file-or-dir>... [--json]
```

## Pipeline

1. Strict JSON parsing (`SG-J*`): duplicate keys, BOM, lone surrogates, syntax.
2. Structural validation (`SG-S*`): kind, `schemaVersion`, `$schema`, Ajv 2020-12 strict mode.
3. Identity (`SG-R*`): duplicate ids, namespace roles.
4. Semantic rules: configuration (`SG-K*`), tokens (`SG-T*`), expressions (`SG-X*`),
   components and patterns (`SG-C*`, `SG-N*`), conditions and precedence (`SG-P*`),
   platform bindings (`SG-B*`), deviations (`SG-D*`),
   licensing (`SG-L*`), privacy (`SG-V*`), approval consistency (`SG-A*`).

Every valid document is projected through the publication allowlist, validated against
its public output schema and scanned for cross-document leaks (`SG-V003`–`SG-V005`).
Reports show `publication.projection` and, separately, `publication.authorized`.

`buildMappingIndex(inputs, { owner, audience })` builds the deterministic mapping index
from public projections; `forward()` and `reconstruct()` map between canonical values and
platform observations, returning determined, partial, ambiguous, unknown or rejected results.
Binding documents also report `coverage.declared` (mapping completeness as written) and
`coverage.conformance` (`not-verified`; implementation conformance is not checked in 0.1).

Complexity limits are configurable: `validateDocuments(inputs, { limits: { maxClauses,
maxCombinations } })` (defaults 256 and 4,096). Exceeding a limit is an error.

The CLI prints `No contract documents were validated.` when given no contracts; with
`--require-documents` it exits 1 in that case.

The report keeps four dimensions separate: schema validity, semantic validity,
implementation conformance (`not-run` in 0.1) and approval status (read from the
document, never changed). Diagnostic codes are listed in `src/diagnostics.ts`; every code
has at least one fixture under `test/fixtures/`.
