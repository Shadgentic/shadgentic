// Static Button parity: canonical contract bindings, resolved through the token engine,
// against the pinned upstream implementation compiled by Tailwind. Value and dependency are
// reported separately. Static implementation evidence only: no browser rendering, no
// accessibility conformance.
//
// Button is the first adapter of the shared code parity core (src/parity/code-parity.ts): the
// enumeration comes from the contract and the code binding, conditions from the validation
// condition engine. This file holds only what is Button-specific: the compared properties, the
// translation of a canonical assignment into the cascade state, and the report metadata.

import { buildModel, consumersFrom, impactOf } from "@shadgentic/tokens"
import { CODE_PROPERTIES, type ButtonCode } from "./code/button-code.ts"
import { cascadeTranslation } from "./code/translation.ts"
import { evaluateCodeParity, type CodeParityAdapter, type ParityStats } from "./parity/code-parity.ts"
import type { CanonicalAssignment, EnumerationScope } from "./parity/enumeration.ts"

export { canonicalResolution, compareCodeProperty, memoizedComparison, type CodeComparisonContext, type Issue, type ParityStats } from "./parity/code-parity.ts"

type Obj = Record<string, any>

export interface ButtonParityInputs {
  configuration: Obj
  tokenSets: Obj[]
  button: Obj
  codeBinding: Obj
  figmaBinding: Obj
  code: ButtonCode
}

const PARTS_PROPERTIES: [string, string][] = [
  ...CODE_PROPERTIES.filter((p) => p !== "icon-size").map((p) => ["part.root", p] as [string, string]),
  ["part.icon-start", "icon-size"],
  ["part.icon-end", "icon-size"],
  ["part.icon", "icon-size"],
]

/** The cascade flags Button's code binding must derive, exactly once each. */
const BUTTON_FLAGS = ["dark", "disabled", "expanded", "focusVisible", "hasPopup", "hover", "iconEnd", "iconStart", "invalid", "pressed"]
const DIRECTION = "sg.config.axis.direction"

/**
 * The canonical-to-cascade translation, derived from the code binding (code/translation.ts).
 * Every Button flag must be derived exactly once; button-group stays standalone (deferred).
 */
export function buttonCascadeTranslation(button: Obj, codeBinding: Obj, scope: EnumerationScope) {
  const t = cascadeTranslation(button, codeBinding, scope)
  if (JSON.stringify(t.flags) !== JSON.stringify(BUTTON_FLAGS)) throw new Error(`Cascade flags derived from ${codeBinding.id}: ${t.flags.join(", ")}; expected ${BUTTON_FLAGS.join(", ")}.`)
  return t.toState
}

export function buttonAdapter(input: Pick<ButtonParityInputs, "button" | "codeBinding" | "code">, scope: EnumerationScope): CodeParityAdapter {
  const toState = buttonCascadeTranslation(input.button, input.codeBinding, scope)
  const args = (a: CanonicalAssignment) => [a.props.get("prop.variant")!, a.props.get("prop.size")!, toState(a)] as const
  return {
    properties: PARTS_PROPERTIES,
    labels: { noParts: "no-icons", noStates: "rest" },
    code: (a) => input.code.properties(...args(a)),
    evaluator(stats) {
      const e = input.code.evaluator(stats)
      return (a) => e.properties(...args(a))
    },
  }
}

// The scope the report's assumptions and deferred list describe; a contract or binding change
// that alters it fails instead of silently changing what the report claims.
const EXPECTED_SCOPE = { fixedContexts: [["sg.config.axis.button-group", "sg.config.button-group.standalone"]], assumedPresent: ["part.label", "part.icon"] }

/**
 * Builds the report. `memoize` (default) reuses evaluations within this execution only when
 * every relevant input is equal; `memoize: false` is the uncached reference path. Both produce
 * identical reports.
 */
export function buildButtonParity(input: ButtonParityInputs, options: { memoize?: boolean; stats?: ParityStats } = {}) {
  return { ...buildButtonParityCore(input, options), impact: buttonParityImpact(input) }
}

/**
 * The report without `impact`: every comparison, classification, exclusion and denominator.
 * It depends only on the Button contract, its token closure, the configuration, the code binding
 * and the code, which makes it cacheable at token-set granularity (ADR S5-48).
 */
export function buildButtonParityCore(input: ButtonParityInputs, options: { memoize?: boolean; stats?: ParityStats } = {}) {
  const r = evaluateCodeParity(
    { component: input.button, configuration: input.configuration, tokenSets: input.tokenSets, codeBinding: input.codeBinding },
    (scope) => buttonAdapter(input, scope),
    options,
  )
  const { scope } = r
  const actual = { fixedContexts: scope.fixedContexts.map((f) => [f.axis, f.value]), assumedPresent: scope.assumedPresent }
  if (JSON.stringify(actual) !== JSON.stringify(EXPECTED_SCOPE)) throw new Error(`Button enumeration scope changed: ${JSON.stringify(actual)}.`)

  // Classes whose declarations no canonical property covers (layout, behavior, rendering).
  const unrepresentedClasses = input.code.candidates.filter((c) =>
    /^(group\/|inline-flex|shrink-0|items-|justify-|bg-clip-|whitespace-|transition-|outline-none|select-none|\[&_svg\]:)/.test(c),
  )
  const values = (id: string) => scope.props.find((p) => p.id === id)!.values.length
  const contextValues = (axis: string) => scope.contexts.find((c) => c.axis === axis)!.values.length
  return {
    reportVersion: 1,
    scope: "Static code parity (Tailwind compilation of the pinned upstream button.tsx). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "Hover-capable device: rules inside @media (hover: hover) apply when hovered.",
      "Browser supports color-mix(): the @supports branches apply.",
      "Standalone buttons only; button-group behavior is deferred to ButtonGroup.",
      "Verified state exclusions are not enumerated; unverified exclusions are.",
    ],
    coverage: {
      variants: values("prop.variant"),
      sizes: values("prop.size"),
      colorModes: contextValues("sg.config.axis.color-mode"),
      directions: contextValues(DIRECTION),
      iconSlotCombinations: scope.partCombinations.length,
      stateCombinations: scope.stateCombinations.length,
      assignments: r.assignments,
      comparisons: r.comparisons,
    },
    value: r.value,
    dependency: r.dependency,
    unsupportedSelectors: input.code.unsupportedSelectors,
    unrepresentedClasses,
    deferred: [{ context: "sg.config.axis.button-group", note: "in-data-[slot=button-group]:rounded-lg is not compared (deferred to ButtonGroup)." }],
    issues: r.issues,
  }
}

/** Token-to-Button impact over the whole token model and both bindings; recomputed on every run. */
export function buttonParityImpact(input: Pick<ButtonParityInputs, "configuration" | "tokenSets" | "button" | "codeBinding" | "figmaBinding">) {
  const model = buildModel([input.configuration as never], input.tokenSets as never)
  const consumers = consumersFrom([input.button as never], [input.figmaBinding as never, input.codeBinding as never])
  const impact = ["sg.token.semantic.primary", "sg.token.base.color.red.600", "sg.token.semantic.radius", "sg.token.base.spacing.2", "sg.token.component.button.height.default"]
    .filter((id) => model.tokens.has(id))
    .map((id) => {
      const i = impactOf(model, id, consumers)
      return {
        token: id,
        dependentTokens: i.tokens.length,
        buttonBindings: i.componentBindings.map((b) => b.binding).sort(),
        figmaVariables: i.platformMappings.filter((p) => p.binding === input.figmaBinding.id).length,
        cssProperties: i.platformMappings.filter((p) => p.binding === input.codeBinding.id).map((p) => p.token),
      }
    })
  return impact
}

export type ButtonParity = ReturnType<typeof buildButtonParity>
export type ButtonParityCore = ReturnType<typeof buildButtonParityCore>
