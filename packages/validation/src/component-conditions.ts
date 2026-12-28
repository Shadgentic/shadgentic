// Component condition evaluation for tools outside validation (for example parity engines). It
// reuses the validation condition scope and DNF engine unchanged: the same domains, derived
// states, part presence and context rules. Conditions are compiled once and matched against
// complete assignments; a condition over a variable the assignment does not define is
// unsupported and throws, never evaluating to false silently.

import { DEFAULT_LIMITS, keysOf, matches, toDnf, type Clause, type Limits, type Value } from "./conditions.ts"
import type { RuleContext } from "./context.ts"
import type { Diagnostic } from "./diagnostics.ts"
import { componentConditionScope } from "./rules/components.ts"

type Obj = Record<string, any>

export interface ComponentConditions {
  /** Variable domains: `prop:<id>`, `state:<id>` (non-derived), `part:<id>`, `context:<axis>`. */
  domains: ReadonlyMap<string, readonly Value[]>
  /** Compiles a contract condition to DNF clauses; throws on an invalid condition. */
  compile(condition: Obj): Clause[]
  /** Whether compiled clauses hold for a complete assignment; throws on an unsupported variable. */
  holds(clauses: readonly Clause[], assignment: ReadonlyMap<string, Value>): boolean
  /**
   * `holds` for assignments that define exactly `variables`, checked once here (throws on an
   * unsupported variable) instead of on every call.
   */
  predicate(clauses: readonly Clause[], variables: ReadonlySet<string>): (assignment: ReadonlyMap<string, Value>) => boolean
}

export function componentConditions(component: Obj, configuration: Obj, limits: Limits = DEFAULT_LIMITS): ComponentConditions {
  const diagnostics: Omit<Diagnostic, "severity">[] = []
  const ctx = {
    axes: new Map((configuration.axes as Obj[]).map((a) => [a.id, { value: a, path: "configuration", pointer: "" }])),
    report: (d: Omit<Diagnostic, "severity">) => diagnostics.push(d),
  } as unknown as RuleContext
  const scope = componentConditionScope(ctx, component as never, "component", component.id)
  // Variables of each compiled condition, computed once (holds runs on every comparison).
  const variables = new WeakMap<readonly Clause[], string[]>()
  return {
    domains: scope.domains,
    compile(condition) {
      diagnostics.length = 0
      const tree = scope.toNormalizable(condition as never, "")
      if (!tree || diagnostics.length) throw new Error(`Invalid condition ${JSON.stringify(condition)}: ${diagnostics.map((d) => d.message).join("; ")}`)
      const clauses = toDnf(tree, scope.domains, limits)
      variables.set(clauses, keysOf(clauses))
      return clauses
    },
    holds(clauses, assignment) {
      let keys = variables.get(clauses)
      if (!keys) variables.set(clauses, (keys = keysOf(clauses)))
      for (const key of keys) if (!assignment.has(key)) throw new Error(`Unsupported condition variable "${key}" (not part of the evaluated scope).`)
      return clauses.some((c) => matches(c, assignment))
    },
    predicate(clauses, scopeVariables) {
      for (const key of variables.get(clauses) ?? keysOf(clauses)) if (!scopeVariables.has(key)) throw new Error(`Unsupported condition variable "${key}" (not part of the evaluated scope).`)
      const flat = clauses.map((c) => [...c])
      return (assignment) => {
        outer: for (const clause of flat) {
          for (const [k, allowed] of clause) if (!allowed.has(assignment.get(k)!)) continue outer
          return true
        }
        return false
      }
    },
  }
}
