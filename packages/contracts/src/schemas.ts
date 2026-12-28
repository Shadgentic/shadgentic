// JSON Schema documents, bundled as modules so validators need no file system or network.

import bindingCode from "../schemas/binding-code.schema.json" with { type: "json" }
import bindingCommon from "../schemas/binding-common.schema.json" with { type: "json" }
import bindingFigma from "../schemas/binding-figma.schema.json" with { type: "json" }
import bindingCodePublic from "../schemas/binding-code.public.schema.json" with { type: "json" }
import bindingFigmaPublic from "../schemas/binding-figma.public.schema.json" with { type: "json" }
import common from "../schemas/common.schema.json" with { type: "json" }
import component from "../schemas/component.schema.json" with { type: "json" }
import configuration from "../schemas/configuration.schema.json" with { type: "json" }
import pattern from "../schemas/pattern.schema.json" with { type: "json" }
import tokenSet from "../schemas/token-set.schema.json" with { type: "json" }
import styleProperties from "../vocabularies/style-properties.json" with { type: "json" }
import transforms from "../vocabularies/transforms.json" with { type: "json" }
import upstreamLock from "../schemas/upstream-lock.schema.json" with { type: "json" }

export const SCHEMA_NAMESPACE = "https://shadgentic.com/schemas/contracts/0.1/"

/** Supported contract file format versions: major 0, minor 1 (0.x minors are breaking). */
export const SUPPORTED_SCHEMA_VERSION = /^0\.1\.\d+$/

export const commonSchema = common
/** Schemas referenced by document schemas but not themselves document kinds. */
export const supportingSchemas = [common, bindingCommon] as const
/** Document schemas keyed by contract `kind`. Components and subcomponents share a schema. */
export const documentSchemas = {
  configuration,
  "token-set": tokenSet,
  component,
  subcomponent: component,
  pattern,
  "binding.figma": bindingFigma,
  "binding.code": bindingCode,
} as const

/**
 * Output schemas for public projections, per kind. Bindings have dedicated closed schemas
 * because sanitization removes fields their source schemas require (verification evidence,
 * deviation approval). Canonical kinds lose only optional fields, so their source schemas
 * apply unchanged.
 */
export const publicSchemas = {
  configuration,
  "token-set": tokenSet,
  component,
  subcomponent: component,
  pattern,
  "binding.figma": bindingFigmaPublic,
  "binding.code": bindingCodePublic,
} as const

/** Artifact schemas: validated records that are not contract documents. */
export const artifactSchemas = { upstreamLock } as const

/** Schema file name per kind, for `$schema` checks. */
export const schemaFileOfKind: Record<ContractKind, string> = {
  configuration: "configuration.schema.json",
  "token-set": "token-set.schema.json",
  component: "component.schema.json",
  subcomponent: "component.schema.json",
  pattern: "pattern.schema.json",
  "binding.figma": "binding-figma.schema.json",
  "binding.code": "binding-code.schema.json",
}

export type ContractKind = keyof typeof documentSchemas

export function isContractKind(kind: unknown): kind is ContractKind {
  return typeof kind === "string" && Object.hasOwn(documentSchemas, kind)
}

export type StyleValueType = "color" | "dimension" | "number" | "fontWeight" | "keyword"
export interface StylePropertyDefinition {
  valueType: StyleValueType
  keywords?: readonly string[]
  /** Also takes a number token: a ratio of the element's font size (a unitless CSS line-height). */
  unitless?: boolean
}
/** Versioned style property vocabulary (vocabularies/style-properties.json). */
export const styleVocabulary = styleProperties as {
  vocabulary: string
  version: string
  properties: Record<string, StylePropertyDefinition>
}

export type TransformReversibility = "reversible" | "contextual" | "lossy" | "from-values"
export interface TransformDefinition {
  platforms: readonly ("figma" | "code")[]
  targets: readonly string[]
  reversibility: TransformReversibility
  requires?: readonly string[]
  valuePairs: "required" | "optional" | "forbidden"
  directions: readonly ("bidirectional" | "to-platform" | "from-platform")[]
  figmaPropertyTypes?: readonly string[]
  /** Vocabulary version that introduced the transform (absent: available since 0.2.0). */
  since?: string
}
/** Versioned transformation vocabulary (vocabularies/transforms.json). Single declaration of transform semantics. */
export const transformVocabulary = transforms as {
  vocabulary: string
  version: string
  transforms: Record<string, TransformDefinition>
}
