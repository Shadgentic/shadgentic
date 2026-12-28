// Public API of @shadgentic/validation. Pure: no file system, network or browser access.

export { runValidation, validateDocuments, validationStatistics, type InputDocument, type ValidateOptions, type ValidationReport, type ValidationRun, type DocumentResult } from "./pipeline.ts"
export type { LoadedDocument } from "./context.ts"
export { DIAGNOSTIC_CODES, severityOf, type Diagnostic, type DiagnosticCode, type Severity } from "./diagnostics.ts"
export { buildMappingIndex, indexDigest, mappingIndexFromRun, INDEX_VERSION, type IndexEntry, type IndexOptions, type IndexResult, type MappingIndex } from "./mapping-index.ts"
export { forward, reconstruct, type Fact, type Forward, type Observation, type Reconstruction, type ReconstructionContext } from "./reconstruct.ts"
export { findLeaks, isAuthorizedForPublication } from "./rules/publication.ts"
export { createLeakMatcher, leakMatcherFor, type LeakMatcher } from "./leak-matcher.ts"
export { componentConditions, type ComponentConditions } from "./component-conditions.ts"
export type { Clause, Value as ConditionValue } from "./conditions.ts"
