// Evaluation diagnostics. Codes are stable; ordering is deterministic.

export const EVALUATION_CODES = {
  "SG-E001": "Reference to an unknown token",
  "SG-E002": "Reference cycle in the resolved configuration",
  "SG-E003": "Token varies over an axis with no selected value",
  "SG-E004": "No value for the selected axis value",
  "SG-E005": "Operand has the wrong type",
  "SG-E006": "Unsupported operator or operand",
  "SG-E007": "Dimension conversion needs context that was not supplied",
  "SG-E009": "Numeric operand out of range",
  "SG-E010": "Result is not a finite number",
  "SG-E011": "Configuration cannot be resolved",
  "SG-E012": "Depends on an unresolved token",
} as const

export type EvaluationCode = keyof typeof EVALUATION_CODES

export interface EvaluationDiagnostic {
  code: EvaluationCode
  tokenId?: string
  message: string
}

export function sortDiagnostics(list: EvaluationDiagnostic[]): EvaluationDiagnostic[] {
  const key = (d: EvaluationDiagnostic) => `${d.tokenId ?? ""}\u0000${d.code}\u0000${d.message}`
  return [...new Map(list.map((d) => [key(d), d])).values()].sort((a, b) => (key(a) < key(b) ? -1 : 1))
}
