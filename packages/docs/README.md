# @shadgentic/docs

Deterministic documentation dataset generator (MIT). Specification facts come only from
canonical contracts, through the validation pipeline, public projections and the token engine.

| Path | Purpose |
| --- | --- |
| `src/generate.ts` | Pure core: `generateDocs(inputs, { audience })` (public by default), final-output leak scan, `verifyOutput` |
| `src/closure.ts` | Publication authorization over the complete dependency closure |
| `src/dataset.ts` | Dataset and manifest types ([`schemas/`](schemas)) |
| `src/typography.ts` | Internal Typography recipes from the Figma text-style capture, through the Figma library binding (Step 6h-3) |
| `scripts/generate.ts` | Wrapper: reads the specification, refuses internal output in CI or on Vercel, writes `generated/<audience>/`, verifies what was written |

Commands (from the repository root):

- `pnpm docs:generate`: public dataset → `packages/docs/generated/public/`.
- `pnpm docs:check`: the written public dataset is fresh, of the public audience and leak-free.
- `pnpm --filter @shadgentic/docs generate --audience internal`: local development only →
  `generated/internal/`. Contains unpublished data; never deploy it.

Outputs are untracked and never a source of truth. Public manifests carry public projection
digests only. Decisions: ADR S5-1 to S5-11.
