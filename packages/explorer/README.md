# @shadgentic/explorer

Token exploration, configuration and platform mapping logic over documentation data (MIT). Pure and
browser-safe; depends only on `@shadgentic/tokens`. Used by the documentation site; designed
for reuse by Studio.

`createExplorer(input)` returns:

- `tokens`, `tokenSets`, `types`, `namespaces`, `search(filters)`, `details(id)`;
- `relations(id, selection)`: direct and transitive dependencies and dependents, component
  bindings and CSS variables affected;
- `axes`, `canonical`, `validate(selection)` (unconfigured placeholders are refused);
- `session(selection)`: `resolve`, `path` (complete resolution path), `previewVariables`
  (authorized css-variable mappings only) and `status` (resolution, implementation support
  from declared evidence only, token-preview capability, static parity, runtime verification;
  combinations are never inferred as verified).

`mappingPanel({ component, binding, index, parity })` returns one platform's mapping panel:
property, state, context, anatomy and token rows with fidelity, reversibility, verification and
a declaration outcome; not-represented and platform-only items; deviations (never conformance);
and the static parity summary with its denominators and exclusions. `MAPPING_OUTCOMES` and
`PARITY_CLASSES` define the outcome classes.

Decisions: ADR S5-18 to S5-28.
