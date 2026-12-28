# @shadgentic/contracts

Schemas, types and loaders for Shadgentic contracts. Licensed under MIT
([`LICENSES/MIT.txt`](../../LICENSES/MIT.txt)) to support interoperability and
third-party integrations.

This package contains **no** Shadgentic contract data. Canonical token, component,
subcomponent and pattern contracts live in [`@shadgentic/specification`](../specification).

Boundaries (ADR 0001):

- No dependency on the website, Studio, the Figma plugin or any Figma SDK.
- No browser or Next.js APIs.
- Consumable by the website, Studio, CLI, Figma plugin, registry and agents.

## Contents (0.1)

| Path | Purpose |
| --- | --- |
| `schemas/common.schema.json` | Shared definitions: ids, versions, status, license, provenance, document header |
| `schemas/configuration.schema.json` | Configuration axes and named configurations |
| `schemas/token-set.schema.json` | Token definitions, literals, aliases and derived expressions |
| `schemas/component.schema.json` | Platform-independent component and subcomponent specifications |
| `schemas/pattern.schema.json` | Pattern and composition specifications |
| `vocabularies/style-properties.json` | Versioned style property vocabulary with typed values |
| `schemas/binding-common.schema.json` | Shared binding definitions: mappings, transformations, verification, deviations |
| `schemas/binding-figma.schema.json` | Private Figma library bindings |
| `schemas/binding-code.schema.json` | Code (React, Tailwind) bindings |
| `vocabularies/transforms.json` | Versioned transformation vocabulary, the single declaration of transform semantics |
| `schemas/binding-*.public.schema.json` | Closed output schemas for public binding projections |
| `publication/allowlists.json` | Versioned explicit publication allowlists per kind |
| `src/projection.ts`, `src/privacy.ts` | Fail-closed public projection, forbidden keys, sensitive strings, identifier patterns |
| `src/json.ts` | Strict JSON parser that rejects duplicate keys, BOMs and lone surrogates |
| `src/canonical.ts`, `src/sha256.ts` | RFC 8785 canonical JSON and portable SHA-256 digests |
| `src/generated/` | TypeScript types generated from the schemas (`pnpm generate`, not committed) |

The JSON Schemas are the only schema authority. Types are generated from them and are
never edited by hand.
