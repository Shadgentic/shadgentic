// Structural validation with Ajv (JSON Schema 2020-12, strict mode). Schemas are compiled
// once per validator instance.

import { Ajv2020, type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js"
import { documentSchemas, publicSchemas, supportingSchemas, type ContractKind } from "@shadgentic/contracts"

export interface StructuralValidator {
  validate(kind: ContractKind, document: unknown): ErrorObject[]
  /** Validates a public projection against the public output schema for its kind. */
  validatePublic(kind: ContractKind, projection: unknown): ErrorObject[]
}

export function createStructuralValidator(): StructuralValidator {
  const warnings: string[] = []
  const ajv = new Ajv2020({
    strict: true,
    allErrors: true,
    validateFormats: false,
    logger: {
      log: () => {},
      warn: (...args: unknown[]) => warnings.push(args.join(" ")),
      error: (...args: unknown[]) => warnings.push(args.join(" ")),
    },
  })
  // Privacy annotation used by binding schemas (ADR 0001 §7). Annotation only.
  ajv.addKeyword({ keyword: "x-sg-visibility", schemaType: "string", metaSchema: { enum: ["public", "private"] } })
  for (const schema of supportingSchemas) ajv.addSchema(schema)

  // Several kinds can share one schema (component, subcomponent); compile each schema once.
  const bySchema = new Map<object, ValidateFunction>()
  const compiled = new Map<ContractKind, ValidateFunction>()
  for (const [kind, schema] of Object.entries(documentSchemas) as [ContractKind, object][]) {
    if (!bySchema.has(schema)) bySchema.set(schema, ajv.compile(schema))
    compiled.set(kind, bySchema.get(schema)!)
  }
  const compiledPublic = new Map<ContractKind, ValidateFunction>()
  for (const [kind, schema] of Object.entries(publicSchemas) as [ContractKind, object][]) {
    if (!bySchema.has(schema)) bySchema.set(schema, ajv.compile(schema))
    compiledPublic.set(kind, bySchema.get(schema)!)
  }
  if (warnings.length) throw new Error(`Schema compilation produced warnings:\n${warnings.join("\n")}`)

  return {
    validate(kind, document) {
      const fn = compiled.get(kind)!
      return fn(document) ? [] : [...(fn.errors ?? [])]
    },
    validatePublic(kind, projection) {
      const fn = compiledPublic.get(kind)!
      return fn(projection) ? [] : [...(fn.errors ?? [])]
    },
  }
}
