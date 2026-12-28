// Shared state for semantic rules: structurally valid documents plus identity indexes.

import type { CodeBinding, Component, Configuration, FigmaBinding, Pattern, TokenSet } from "@shadgentic/contracts"
import { severityOf, type Diagnostic, type Severity } from "./diagnostics.ts"

export type ConfigurationDoc = Configuration.ShadgenticConfigurationContract
export type TokenSetDoc = TokenSet.ShadgenticTokenSetContract
export type Axis = ConfigurationDoc["axes"][number]
export type NamedConfiguration = NonNullable<ConfigurationDoc["configurations"]>[number]
export type Token = TokenSetDoc["tokens"][number]
export type ComponentDoc = Component.ShadgenticComponentContract
export type PatternDoc = Pattern.ShadgenticPatternContract
export type FigmaBindingDoc = FigmaBinding.ShadgenticFigmaBinding
export type CodeBindingDoc = CodeBinding.ShadgenticCodeBinding

export type LoadedDocument =
  | { path: string; kind: "configuration"; data: ConfigurationDoc }
  | { path: string; kind: "token-set"; data: TokenSetDoc }
  | { path: string; kind: "component" | "subcomponent"; data: ComponentDoc }
  | { path: string; kind: "pattern"; data: PatternDoc }
  | { path: string; kind: "binding.figma"; data: FigmaBindingDoc }
  | { path: string; kind: "binding.code"; data: CodeBindingDoc }

export interface Located<T> {
  value: T
  path: string
  pointer: string
}

export interface RuleContext {
  documents: LoadedDocument[]
  axes: Map<string, Located<Axis>>
  /** Axis value id → owning axis id. */
  axisOfValue: Map<string, string>
  configurations: Map<string, Located<NamedConfiguration>>
  tokens: Map<string, Located<Token>>
  components: Map<string, Located<ComponentDoc>>
  patterns: Map<string, Located<PatternDoc>>
  /** Token set id → token ids it defines. */
  tokenSets: Map<string, string[]>
  /** Binding path → members with only partial declared coverage. */
  partialCoverage: Map<string, Set<string>>
  report(diagnostic: Omit<Diagnostic, "severity"> & { severity?: Severity }): void
}

export function makeReporter(sink: Diagnostic[]): RuleContext["report"] {
  return (d) => sink.push({ ...d, severity: d.severity ?? severityOf(d.code) })
}
