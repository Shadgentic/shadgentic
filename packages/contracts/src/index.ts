// Public entry point for Shadgentic contract schemas, types and portable primitives.
// Must stay free of contract data, website code, browser APIs and Figma SDKs (ADR 0001).

export { parseStrictJson, escapePointerToken, type JsonValue, type JsonIssue, type ParseResult } from "./json.ts"
export { canonicalize, digest, CanonicalizationError } from "./canonical.ts"
export { sha256Hex } from "./sha256.ts"
export { isSgId, idNamespace, SG_ID_PATTERN } from "./ids.ts"
export {
  isPublicProjection,
  projectPublic,
  publicationAllowlists,
  type ProjectionResult,
  type PublicationAllowlists,
  type PublicProjection,
} from "./projection.ts"
export {
  collectSensitiveStrings,
  FORBIDDEN_PUBLIC_KEYS,
  isForbiddenPublicKey,
  LEAK_SUBSTRING_MIN_LENGTH,
  PRIVATE_IDENTIFIER_PATTERNS,
} from "./privacy.ts"
export {
  commonSchema,
  artifactSchemas,
  documentSchemas,
  publicSchemas,
  isContractKind,
  SCHEMA_NAMESPACE,
  SUPPORTED_SCHEMA_VERSION,
  schemaFileOfKind,
  styleVocabulary,
  supportingSchemas,
  transformVocabulary,
  type TransformDefinition,
  type TransformReversibility,
  type ContractKind,
  type StylePropertyDefinition,
  type StyleValueType,
} from "./schemas.ts"
export type * as Configuration from "./generated/configuration.d.ts"
export type * as TokenSet from "./generated/token-set.d.ts"
export type * as Component from "./generated/component.d.ts"
export type * as Pattern from "./generated/pattern.d.ts"
export type * as FigmaBinding from "./generated/binding-figma.d.ts"
export type * as CodeBinding from "./generated/binding-code.d.ts"
