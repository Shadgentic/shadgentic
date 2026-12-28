// Structured diagnostics. Every code the validator can emit is registered here; a test
// ensures each one is exercised by at least one invalid fixture.

export type Severity = "error" | "warning"

export const DIAGNOSTIC_CODES = {
  // JSON input
  "SG-J001": "Invalid JSON syntax",
  "SG-J002": "Duplicate object key",
  "SG-J003": "Byte-order mark not allowed",
  "SG-J004": "Lone UTF-16 surrogate in string",
  // Structural (schema)
  "SG-S001": "Document does not match its schema",
  "SG-S002": "Unknown or missing contract kind",
  "SG-S003": "Unsupported schemaVersion",
  "SG-S004": "$schema does not match the document kind",
  // References and identity
  "SG-R001": "Duplicate identifier",
  "SG-R002": "Identifier namespace does not match its role",
  // Configuration
  "SG-K001": "Axis default is not one of the axis values",
  "SG-K002": "Selection names an unknown axis",
  "SG-K003": "Selection names a value that does not belong to the axis",
  "SG-K004": "Runtime or context axis cannot be selected by a configuration",
  "SG-K005": "Configuration extends an unknown configuration",
  "SG-K006": "Configuration extends chain contains a cycle",
  "SG-K007": "Resolved configuration leaves an axis without a value",
  // Tokens
  "SG-T001": "Reference to an unknown token",
  "SG-T002": "Token reference cycle",
  "SG-T003": "Alias target has a different type",
  "SG-T004": "Token varies over an unknown axis",
  "SG-T005": "Token varies over an axis that does not drive token values",
  "SG-T006": "Variant selection does not match the token's axes",
  "SG-T007": "Axis value is not covered by the token",
  "SG-T008": "Axis value is covered more than once",
  "SG-T009": "Multi-axis token resolution is not supported by this validator version",
  "SG-T010": "Literal kind does not match the token type",
  "SG-T011": "Color component out of range for its color space",
  "SG-T012": "Token declares axes but has a single value",
  // Expressions
  "SG-X001": "Wrong number of operands",
  "SG-X002": "Operand has the wrong type",
  "SG-X003": "Expression result type does not match the token type",
  "SG-X004": "Incompatible dimension units",
  "SG-X005": "Numeric operand out of range",
  // Components, subcomponents and patterns
  "SG-C001": "Duplicate local id",
  "SG-C002": "Default value is not valid for the prop",
  "SG-C003": "Extension prop lacks approval evidence",
  "SG-C004": "Reference to an unknown local entity",
  "SG-C005": "Reference to an unknown component",
  "SG-C006": "Parent and subcomponent declarations disagree",
  "SG-C007": "Subcomponent id does not extend its parent id",
  "SG-C008": "Style property is not in the style vocabulary",
  "SG-C009": "Binding value does not match the style property type",
  "SG-C010": "Binding references an unknown token",
  "SG-C011": "Derived state uses values its prop cannot take",
  "SG-C012": "Context axis is unknown or cannot be a context",
  "SG-C014": "State exclusion relies on unverified upstream evidence",
  // Conditions and precedence
  "SG-P001": "Condition references an unknown or unavailable variable",
  "SG-P002": "Condition value is outside the variable's domain",
  "SG-P003": "Condition exceeds the clause limit",
  "SG-P004": "Overlapping bindings share a priority",
  "SG-P005": "Binding is always overridden by higher-priority bindings",
  "SG-P006": "Required binding is not covered",
  "SG-P007": "Check exceeds the combination limit",
  "SG-P008": "Binding condition can never hold",
  // Patterns
  "SG-N001": "Pattern uses an unknown contract",
  "SG-N002": "Used contract version is outside the declared range",
  "SG-N003": "Region accepts a contract not declared in uses",
  "SG-N004": "Pattern part or region parent is unknown, invalid or cyclic",
  "SG-N005": "Pattern part depicts a contract not declared in uses",
  "SG-N006": "Pattern token binding names a region, a depicting part or a component token",
  // Platform bindings
  "SG-B001": "Binding references an unknown contract or a version outside its range",
  "SG-B002": "Mapping target is not a member of the contract",
  "SG-B003": "Value pair names an unknown or repeated canonical value",
  "SG-B004": "Platform value is not a declared option or is repeated",
  "SG-B005": "Declared cardinality does not match the value pairs",
  "SG-B006": "Declared reversibility does not match the effective reversibility",
  "SG-B007": "Direction is incompatible with reversibility or lacks a preferred value",
  "SG-B008": "Simultaneous canonical members lack a complete precedence",
  "SG-B009": "Transformation is not allowed here or its vocabulary version is unsupported",
  "SG-B010": "Canonical member or value is neither mapped nor declared not represented",
  "SG-B011": "Platform option is neither mapped nor declared platform-only",
  "SG-B012": "Member is mapped twice with equal priority and overlapping conditions",
  "SG-B013": "Duplicate platform name, deviation or binding",
  "SG-B014": "Token mapping references an unknown token or leaves a token set uncovered",
  "SG-B015": "Mode mapping is invalid or incomplete",
  "SG-B016": "Code binding does not preserve the upstream API",
  "SG-B017": "Figma anatomy mapping is invalid, duplicated or ambiguous",
  // Deviations
  "SG-D001": "Required approved deviation is missing or of the wrong kind",
  "SG-D002": "Deviation reference cannot be resolved",
  "SG-D003": "Deviation is never referenced",
  // Licensing and provenance
  "SG-L001": "Published document uses a license that is not approved for distribution",
  "SG-L002": "Upstream-derived material under LicenseRef-Shadgentic requires licensing review",
  "SG-L003": "Token-level license is not a license of the token's upstream provenance",
  // Privacy
  "SG-V001": "Value looks like a private platform identifier",
  "SG-V003": "Public projection does not match its public output schema",
  "SG-V004": "Public projection contains a private or approval value",
  "SG-V005": "Publication allowlist is missing or would publish forbidden keys",
  // Approval
  "SG-A001": "Approved or published document fails validation",
} as const

export type DiagnosticCode = keyof typeof DIAGNOSTIC_CODES

/** Codes that flag a review need rather than block. Every other code is an error. */
const WARNING_CODES: ReadonlySet<DiagnosticCode> = new Set(["SG-L002", "SG-C014", "SG-P005", "SG-P008", "SG-D003"])

export function severityOf(code: DiagnosticCode): Severity {
  return WARNING_CODES.has(code) ? "warning" : "error"
}

export interface Diagnostic {
  code: DiagnosticCode
  severity: Severity
  /** Document path as given to the validator (relative, forward slashes). */
  path: string
  /** RFC 6901 JSON pointer within the document; "" for the whole document. */
  pointer: string
  message: string
  entityId?: string
  expected?: string
  observed?: string
}

export function compareDiagnostics(a: Diagnostic, b: Diagnostic): number {
  return (
    cmp(a.path, b.path) ||
    cmp(a.pointer, b.pointer) ||
    cmp(a.code, b.code) ||
    cmp(a.message, b.message)
  )
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
