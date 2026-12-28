# Validation fixtures

All fixtures are synthetic test data (MIT). They are not Shadgentic specification data.

## Layout

| Path | Purpose |
| --- | --- |
| `bases/<name>/` | Shared documents: `minimal`, `full-config`, `component-library`, `bindings` |
| `valid/…/case.json`, `invalid/…/case.json` | Derived cases: a base plus per-file operations |
| `invalid/json/*/` | Literal cases with files that are deliberately not valid JSON, plus `expected.json` |
| `manifest.json` | SHA-256 of every materialized file and the expected codes for every case |

## Derived cases

```json
{
  "base": "bindings",
  "files": {
    "binding-figma.json": { "patch": [{ "op": "replace", "path": "/components/0/use/range", "value": "^0.2.0" }] },
    "extra.json": { "content": { "…": "…" } },
    "binding-code.json": { "remove": true }
  },
  "expected": { "codes": ["SG-B001"] }
}
```

- `patch` applies RFC 6902 operations (`add`, `remove`, `replace`, `test`) with RFC 6901
  pointers. Invalid pointers, out-of-range indexes, missing members and the segments
  `__proto__`, `constructor` and `prototype` are rejected. A failed operation fails the case.
- Materialized documents are serialized as `JSON.stringify(doc, null, 2)` plus a newline.
- The patch engine (`test/support/json-patch.ts`) is test infrastructure only.

## Equivalence

`fixture-equivalence.test.ts` materializes every case and requires every file's SHA-256 and
the expected codes to match `manifest.json`. The manifest was first recorded from the
literal fixtures before the migration (`main@1c78e18`). After an intentional fixture change,
regenerate it with `pnpm --filter @shadgentic/validation fixtures:manifest` and review the diff.
