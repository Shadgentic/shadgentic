// @shadgentic/tokens: pure, deterministic token engine. No file system, network or browser APIs.

export { ACHROMATIC_CHROMA_EPSILON, clampToSrgb, convert, deltaEOK, gamutMapToSrgb, inSrgbGamut, xyzToOklab, type Color, type ColorSpace } from "./color.ts"
export { compareValues, PARITY_TOLERANCES, type ParityResult } from "./compare.ts"
export { extendsChain, resolveConfiguration, resolveSelection, SELECTABLE_AXIS_KINDS, type Chain, type ResolvedConfiguration, type RuntimeSelection } from "./configuration.ts"
export { EVALUATION_CODES, sortDiagnostics, type EvaluationCode, type EvaluationDiagnostic } from "./diagnostics.ts"
export { createResolver, mix, selectVariant, type Resolution, type ResolvedValue, type ResolverOptions } from "./evaluate.ts"
export { consumersFrom, dependenciesOf, dependencyGraph, directReferences, impactOf, type Consumers, type Impact } from "./graph.ts"
export { buildModel, type ConfigurationDoc, type Token, type TokenModel, type TokenSetDoc, type TokenValue } from "./model.ts"
export { round6, serializeResolved } from "./serialize.ts"
export { convertDimension, DEFAULT_DIMENSION_CONTEXT, type Dimension, type DimensionContext, type Unit } from "./units.ts"
export { customProperties, parseCssValue, type CssValue } from "./css.ts"
export { canonicalSnapshot, snapshotHash, SNAPSHOT_HASH, type HashableSnapshot } from "./snapshot-hash.ts"
export { withAgreedValues, type AgreedValues, type Snapshot, type SnapshotCollection, type SnapshotValue, type SnapshotVariable } from "./figma-snapshot.ts"
