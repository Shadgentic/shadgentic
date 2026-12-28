// Validation pipeline: strict parse → structural (schema) → identity index → semantic rules.
// The report keeps four independent dimensions: schema validity, semantic validity,
// implementation conformance (not run in 0.1) and approval status (read from the document,
// never set by validation).

import {
  isContractKind,
  type PublicationAllowlists,
  type PublicProjection,
  parseStrictJson,
  SCHEMA_NAMESPACE,
  schemaFileOfKind,
  sha256Hex,
  SUPPORTED_SCHEMA_VERSION,
} from "@shadgentic/contracts"
import pkg from "../package.json" with { type: "json" }
import { createStructuralValidator, type StructuralValidator } from "./ajv.ts"
import { makeReporter, type LoadedDocument, type RuleContext } from "./context.ts"
import { compareDiagnostics, type Diagnostic } from "./diagnostics.ts"
import { DEFAULT_LIMITS, type Limits } from "./conditions.ts"
import { checkComponents } from "./rules/components.ts"
import { checkConfiguration } from "./rules/configuration.ts"
import { checkPlatformBindings } from "./rules/platform-bindings.ts"
import { checkLicensing, checkPrivacy, checkTokenLicensing, type GovernanceOptions } from "./rules/governance.ts"
import { checkPublication, isAuthorizedForPublication, sensitiveStrings } from "./rules/publication.ts"
import { checkTokens } from "./rules/tokens.ts"

export interface InputDocument {
  /** Relative path with forward slashes. Used for ordering and diagnostics only. */
  path: string
  content: string
}

export type ValidateOptions = Partial<GovernanceOptions> & {
  /** Deterministic complexity limits. Exceeding one is an error, never a skipped check. */
  limits?: Partial<Limits>
  /** Override of the publication allowlists. For tests of fail-closed behavior only. */
  publicationAllowlists?: PublicationAllowlists
}

export interface DocumentResult {
  path: string
  id?: string
  kind?: string
  /** Lifecycle status as written in the document. Validation never changes it. */
  approval?: string
  schema: "pass" | "fail"
  semantic: "pass" | "fail" | "not-run"
  /**
   * Bindings only. `declared` is completeness of the binding as written (every canonical member
   * and platform option accounted for). It is not implementation conformance, which needs
   * verification evidence and is not checked by validator 0.1.
   */
  coverage?: {
    declared: "complete" | "partial" | "incomplete"
    /** Members covered only conditionally or without preserving information (ADR S2-45). */
    partialMembers: string[]
    conformance: "not-verified"
  }
  /**
   * Public projection status. `projection` is sanitization; `authorized` is the separate
   * decision to publish (status published, plus an explicit grant for organization bindings).
   */
  publication?: { projection: "valid" | "invalid"; authorized: boolean }
}

export interface ValidationReport {
  validator: { name: string; version: string }
  inputs: { path: string; sha256: string }[]
  documents: DocumentResult[]
  /** Conformance of implementations (CSS, Figma) to contracts. Not performed by validator 0.1. */
  conformance: "not-run"
  /** `documents` counts every input; zero means nothing was validated. */
  summary: { documents: number; errors: number; warnings: number }
  diagnostics: Diagnostic[]
}

const DEFAULT_OPTIONS: GovernanceOptions = { approvedLicenses: ["MIT", "Apache-2.0", "ISC"] }

let sharedStructural: StructuralValidator | undefined

export function validateDocuments(inputs: InputDocument[], options: ValidateOptions = {}): ValidationReport {
  return runValidation(inputs, options).report
}

/** Internal result shared with the mapping index builder. */
export interface ValidationRun {
  report: ValidationReport
  ctx: RuleContext
  /** Valid public projections by document path. */
  projections: ReadonlyMap<string, PublicProjection>
  sensitive: ReadonlySet<string>
}

// Validation results are reused within a process for identical inputs and options. Reuse is
// keyed by the exact (path-sorted) input contents and every validation option, so any change to
// a document (status, license, approval, data) or option produces a fresh run. Runs are deeply
// immutable whether fresh or reused; only the two most recent are retained.
const MEMO_SIZE = 2
const memo: { key: string; run: ValidationRun }[] = []
const statistics = { requests: 0, executions: 0 }

/** Validation requests and actual executions in this process (diagnostics and benchmarks). */
export function validationStatistics(): Readonly<typeof statistics> {
  return { ...statistics }
}

const byPath = (a: InputDocument, b: InputDocument) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)

export function runValidation(inputs: InputDocument[], options: ValidateOptions = {}): ValidationRun {
  statistics.requests++
  const key = JSON.stringify([
    options.approvedLicenses ?? DEFAULT_OPTIONS.approvedLicenses,
    { ...DEFAULT_LIMITS, ...options.limits },
    options.publicationAllowlists ?? null,
    [...inputs].sort(byPath).map((i) => [i.path, i.content]),
  ])
  const hit = memo.find((e) => e.key === key)
  if (hit) return hit.run
  statistics.executions++
  const run = sealed(executeValidation(inputs, options))
  memo.unshift({ key, run })
  memo.length = Math.min(memo.length, MEMO_SIZE)
  return run
}

/** A Map or Set whose contents can no longer change once constructed. */
class SealedMap<K, V> extends Map<K, V> {
  #sealed = false
  constructor(entries: Iterable<readonly [K, V]>) {
    super(entries)
    this.#sealed = true
  }
  override set(k: K, v: V): this {
    if (this.#sealed) throw new TypeError("Validation results are immutable.")
    return super.set(k, v)
  }
  override delete(): boolean {
    throw new TypeError("Validation results are immutable.")
  }
  override clear(): void {
    throw new TypeError("Validation results are immutable.")
  }
}
class SealedSet<T> extends Set<T> {
  #sealed = false
  constructor(values: Iterable<T>) {
    super(values)
    this.#sealed = true
  }
  override add(v: T): this {
    if (this.#sealed) throw new TypeError("Validation results are immutable.")
    return super.add(v)
  }
  override delete(): boolean {
    throw new TypeError("Validation results are immutable.")
  }
  override clear(): void {
    throw new TypeError("Validation results are immutable.")
  }
}

/** Deeply freezes a run: objects and arrays are frozen, Maps and Sets replaced by sealed copies. */
function sealed<T>(value: T, seen = new Map<unknown, unknown>()): T {
  if (!value || typeof value !== "object") return value
  if (seen.has(value)) return seen.get(value) as T
  if (value instanceof Map) {
    const out = new SealedMap<unknown, unknown>([])
    seen.set(value, out)
    for (const [k, v] of value) Map.prototype.set.call(out, sealed(k, seen), sealed(v, seen))
    return out as T
  }
  if (value instanceof Set) {
    const out = new SealedSet<unknown>([])
    seen.set(value, out)
    for (const v of value) Set.prototype.add.call(out, sealed(v, seen))
    return out as T
  }
  seen.set(value, value)
  for (const k of Object.keys(value)) {
    const v = (value as Record<string, unknown>)[k]
    const s = sealed(v, seen)
    if (s !== v) (value as Record<string, unknown>)[k] = s
  }
  return Object.freeze(value)
}

function executeValidation(inputs: InputDocument[], options: ValidateOptions = {}): ValidationRun {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  const limits: Limits = { ...DEFAULT_LIMITS, ...options.limits }
  const structural = (sharedStructural ??= createStructuralValidator())
  const diagnostics: Diagnostic[] = []
  const report = makeReporter(diagnostics)
  const sorted = [...inputs].sort(byPath)

  const results: DocumentResult[] = []
  const loaded: LoadedDocument[] = []

  for (const input of sorted) {
    const result: DocumentResult = { path: input.path, schema: "fail", semantic: "not-run" }
    results.push(result)

    const parsed = parseStrictJson(input.content)
    if (!parsed.ok) {
      for (const issue of parsed.issues) {
        report({ code: issue.code, path: input.path, pointer: issue.pointer, message: `${issue.message} (offset ${issue.offset})` })
      }
      continue
    }
    const data = parsed.value
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      report({ code: "SG-S002", path: input.path, pointer: "", message: "A contract document must be a JSON object." })
      continue
    }
    if (typeof data.id === "string") result.id = data.id
    if (typeof data.status === "string") result.approval = data.status
    if (!isContractKind(data.kind)) {
      report({ code: "SG-S002", path: input.path, pointer: "/kind", observed: String(data.kind), message: "Unknown or missing contract kind." })
      continue
    }
    result.kind = data.kind
    if (typeof data.schemaVersion !== "string" || !SUPPORTED_SCHEMA_VERSION.test(data.schemaVersion)) {
      report({
        code: "SG-S003",
        path: input.path,
        pointer: "/schemaVersion",
        expected: "0.1.x",
        observed: String(data.schemaVersion),
        message: "Unsupported schemaVersion.",
      })
      continue
    }
    const expectedSchema = `${SCHEMA_NAMESPACE}${schemaFileOfKind[data.kind]}`
    let structuralOk = true
    if (data.$schema !== undefined && data.$schema !== expectedSchema) {
      structuralOk = false
      report({ code: "SG-S004", path: input.path, pointer: "/$schema", expected: expectedSchema, observed: String(data.$schema), message: "$schema does not match kind." })
    }
    for (const e of structural.validate(data.kind, data)) {
      structuralOk = false
      const extra = e.params && "unevaluatedProperty" in e.params ? ` "${String(e.params.unevaluatedProperty)}"` : ""
      report({ code: "SG-S001", path: input.path, pointer: e.instancePath, message: `${e.keyword}: ${e.message ?? ""}${extra}` })
    }
    if (!structuralOk) continue
    result.schema = "pass"
    loaded.push({ path: input.path, kind: data.kind, data } as unknown as LoadedDocument)
  }

  const ctx = buildContext(loaded, report)
  checkConfiguration(ctx)
  checkTokens(ctx)
  checkComponents(ctx, limits)
  checkPlatformBindings(ctx, limits)
  checkLicensing(ctx, opts)
  checkTokenLicensing(ctx)
  checkPrivacy(ctx)
  const sensitive = sensitiveStrings(ctx.documents)
  const projections = checkPublication(ctx, structural, sensitive, options.publicationAllowlists)

  const errorPaths = new Set(diagnostics.filter((d) => d.severity === "error").map((d) => d.path))
  const COVERAGE_CODES = new Set(["SG-B010", "SG-B011", "SG-B014", "SG-B015"])
  const incompletePaths = new Set(diagnostics.filter((d) => COVERAGE_CODES.has(d.code)).map((d) => d.path))
  for (const result of results) {
    if (result.schema === "pass") result.semantic = errorPaths.has(result.path) ? "fail" : "pass"
    if (result.schema === "pass" && result.kind?.startsWith("binding.")) {
      const partialMembers = [...(ctx.partialCoverage.get(result.path) ?? [])].sort()
      result.coverage = {
        declared: incompletePaths.has(result.path) ? "incomplete" : partialMembers.length ? "partial" : "complete",
        partialMembers,
        conformance: "not-verified",
      }
    }
    const doc = ctx.documents.find((d) => d.path === result.path)
    if (doc) result.publication = { projection: projections.has(result.path) ? "valid" : "invalid", authorized: isAuthorizedForPublication(doc) }
    if ((result.approval === "approved" || result.approval === "published") && errorPaths.has(result.path)) {
      report({
        code: "SG-A001",
        path: result.path,
        pointer: "/status",
        entityId: result.id,
        message: `Document is "${result.approval}" but fails validation. Validation results never change approval status.`,
      })
    }
  }

  diagnostics.sort(compareDiagnostics)
  const validationReport: ValidationReport = {
    validator: { name: pkg.name, version: pkg.version },
    inputs: sorted.map((d) => ({ path: d.path, sha256: sha256Hex(new TextEncoder().encode(d.content)) })),
    documents: results,
    conformance: "not-run",
    summary: {
      documents: sorted.length,
      errors: diagnostics.filter((d) => d.severity === "error").length,
      warnings: diagnostics.filter((d) => d.severity === "warning").length,
    },
    diagnostics,
  }
  return { report: validationReport, ctx, projections, sensitive }
}

const NAMESPACE_OF_KIND: Record<LoadedDocument["kind"], string> = {
  configuration: "config",
  "token-set": "tokenset",
  component: "component",
  subcomponent: "component",
  pattern: "pattern",
  "binding.figma": "binding",
  "binding.code": "binding",
}

function buildContext(documents: LoadedDocument[], report: RuleContext["report"]): RuleContext {
  const ctx: RuleContext = {
    documents,
    axes: new Map(),
    axisOfValue: new Map(),
    configurations: new Map(),
    tokens: new Map(),
    components: new Map(),
    patterns: new Map(),
    tokenSets: new Map(),
    partialCoverage: new Map(),
    report,
  }
  const owners = new Map<string, string>()
  const claim = (id: string, path: string, pointer: string): boolean => {
    const prior = owners.get(id)
    if (prior !== undefined) {
      report({ code: "SG-R001", path, pointer, entityId: id, message: `"${id}" is already defined at ${prior}.` })
      return false
    }
    owners.set(id, `${path}#${pointer}`)
    return true
  }

  for (const doc of documents) {
    const expectedNamespace = NAMESPACE_OF_KIND[doc.kind]
    if (doc.data.id.split(".")[1] !== expectedNamespace) {
      report({
        code: "SG-R002",
        path: doc.path,
        pointer: "/id",
        entityId: doc.data.id,
        expected: `sg.${expectedNamespace}.…`,
        message: `A ${doc.kind} document id must use the "${expectedNamespace}" namespace.`,
      })
    }
    claim(doc.data.id, doc.path, "/id")

    if (doc.kind === "configuration") {
      doc.data.axes.forEach((axis, i) => {
        const pointer = `/axes/${i}`
        if (claim(axis.id, doc.path, `${pointer}/id`)) ctx.axes.set(axis.id, { value: axis, path: doc.path, pointer })
        axis.values.forEach((v, j) => {
          if (claim(v.id, doc.path, `${pointer}/values/${j}/id`)) ctx.axisOfValue.set(v.id, axis.id)
        })
      })
      doc.data.configurations?.forEach((c, i) => {
        const pointer = `/configurations/${i}`
        if (claim(c.id, doc.path, `${pointer}/id`)) ctx.configurations.set(c.id, { value: c, path: doc.path, pointer })
      })
    } else if (doc.kind === "component" || doc.kind === "subcomponent") {
      ctx.components.set(doc.data.id, { value: doc.data, path: doc.path, pointer: "" })
    } else if (doc.kind === "pattern") {
      ctx.patterns.set(doc.data.id, { value: doc.data, path: doc.path, pointer: "" })
    } else if (doc.kind === "token-set") {
      ctx.tokenSets.set(doc.data.id, doc.data.tokens.map((t) => t.id))
      doc.data.tokens.forEach((t, i) => {
        const pointer = `/tokens/${i}`
        if (claim(t.id, doc.path, `${pointer}/id`)) ctx.tokens.set(t.id, { value: t, path: doc.path, pointer })
      })
    }
  }
  return ctx
}

