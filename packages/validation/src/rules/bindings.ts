// Token bindings shared by components and patterns: style vocabulary, value types, explicit
// precedence (ambiguity and reachability) and coverage of required bindings.

import { styleVocabulary, type Component } from "@shadgentic/contracts"
import {
  assignments,
  describeAssignment,
  keysOf,
  LimitExceeded,
  matches,
  overlaps,
  toDnf,
  type Clause,
  type Domains,
  type Limits,
  type Normalizable,
} from "../conditions.ts"
import type { RuleContext } from "../context.ts"

type TokenBinding = Component.TokenBinding
type Condition = Component.Condition

/** Translates contract conditions into normalizable trees; reports unknown variables and values. */
export interface ConditionScope {
  domains: Domains
  exclusions: Clause[]
  toNormalizable(c: Condition, pointer: string): Normalizable | undefined
}

export interface BindingOwner {
  id: string
  path: string
  pointer: string
  bindings: TokenBinding[]
  required: { part: string; property: string }[]
  parts: ReadonlySet<string>
  scope: ConditionScope
}

interface Normalized {
  binding: TokenBinding
  index: number
  clauses: Clause[]
}

export function checkBindings(ctx: RuleContext, owner: BindingOwner, limits: Limits): void {
  const { path, pointer, id: entityId } = owner
  const groups = new Map<string, Normalized[]>()
  // Groups with a binding whose condition was rejected (already reported). Their precedence
  // and coverage checks would only produce misleading follow-on diagnostics.
  const incomplete = new Set<string>()

  owner.bindings.forEach((b, i) => {
    const at = `${pointer}/tokenBindings/${i}`
    if (!owner.parts.has(b.part)) {
      ctx.report({ code: "SG-C004", path, pointer: `${at}/part`, entityId, message: `Unknown part "${b.part}".` })
    }
    checkValueType(ctx, b, path, at, entityId)

    const key = `${b.part}\u0000${b.property}`
    let clauses: Clause[] = [new Map()]
    if (b.when) {
      const tree = owner.scope.toNormalizable(b.when, `${at}/when`)
      if (!tree) {
        incomplete.add(key)
        return
      }
      try {
        clauses = toDnf(tree, owner.scope.domains, limits)
      } catch (e) {
        if (!(e instanceof LimitExceeded)) throw e
        ctx.report({ code: "SG-P003", path, pointer: `${at}/when`, entityId, message: e.message })
        incomplete.add(key)
        return
      }
      clauses = clauses.filter((c) => overlaps(c, new Map(), owner.scope.exclusions))
      if (clauses.length === 0) {
        ctx.report({ code: "SG-P008", path, pointer: `${at}/when`, entityId, message: `Binding "${b.id}" can never apply.` })
        return
      }
    }
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push({ binding: b, index: i, clauses })
  })

  for (const [key, group] of groups) {
    if (incomplete.has(key)) continue
    // Ambiguity: overlapping bindings with equal priority.
    for (let x = 0; x < group.length; x++)
      for (let y = x + 1; y < group.length; y++) {
        const a = group[x]!, b = group[y]!
        if (a.binding.priority !== b.binding.priority) continue
        if (a.clauses.some((ca) => b.clauses.some((cb) => overlaps(ca, cb, owner.scope.exclusions)))) {
          ctx.report({
            code: "SG-P004",
            path,
            pointer: `${pointer}/tokenBindings/${b.index}`,
            entityId,
            message: `Bindings "${a.binding.id}" and "${b.binding.id}" can both apply with priority ${a.binding.priority}.`,
          })
        }
      }

    // Reachability: some assignment where the binding applies and no higher priority does.
    for (const item of group) {
      const higher = group.filter((g) => g.binding.priority > item.binding.priority)
      if (higher.length === 0) continue
      const keys = keysOf([...item.clauses, ...higher.flatMap((h) => h.clauses)])
      const reached = enumerate(ctx, owner, keys, limits, `${pointer}/tokenBindings/${item.index}`, (a) =>
        item.clauses.some((c) => matches(c, a)) && !higher.some((h) => h.clauses.some((c) => matches(c, a))),
      )
      if (reached === false) {
        ctx.report({
          code: "SG-P005",
          path,
          pointer: `${pointer}/tokenBindings/${item.index}`,
          entityId,
          message: `Binding "${item.binding.id}" is always overridden by higher-priority bindings.`,
        })
      }
    }
  }

  owner.required.forEach((r, i) => {
    const at = `${pointer}/required/${i}`
    if (!owner.parts.has(r.part)) {
      ctx.report({ code: "SG-C004", path, pointer: `${at}/part`, entityId, message: `Unknown part "${r.part}".` })
      return
    }
    const key = `${r.part}\u0000${r.property}`
    if (incomplete.has(key)) return
    const group = groups.get(key) ?? []
    const keys = keysOf(group.flatMap((g) => g.clauses))
    let firstGap: ReadonlyMap<string, string | boolean> | undefined
    const gapFound = enumerate(ctx, owner, keys, limits, at, (a) => {
      const covered = group.some((g) => g.clauses.some((c) => matches(c, a)))
      if (!covered) firstGap = a
      return !covered
    })
    if (gapFound === true) {
      ctx.report({
        code: "SG-P006",
        path,
        pointer: at,
        entityId,
        message: `No binding sets ${r.property} on ${r.part} when ${describeAssignment(firstGap!)}.`,
      })
    }
  })
}

/** Returns true if `found` holds for some assignment, false if never, undefined if the limit was hit (reported). */
function enumerate(
  ctx: RuleContext,
  owner: BindingOwner,
  keys: string[],
  limits: Limits,
  pointer: string,
  found: (a: ReadonlyMap<string, string | boolean>) => boolean,
): boolean | undefined {
  try {
    for (const a of assignments(keys, owner.scope.domains, owner.scope.exclusions, limits)) if (found(a)) return true
    return false
  } catch (e) {
    if (!(e instanceof LimitExceeded)) throw e
    ctx.report({ code: "SG-P007", path: owner.path, pointer, entityId: owner.id, message: e.message })
    return undefined
  }
}

function checkValueType(ctx: RuleContext, b: TokenBinding, path: string, at: string, entityId: string) {
  const def = styleVocabulary.properties[b.property]
  if (!def) {
    ctx.report({
      code: "SG-C008",
      path,
      pointer: `${at}/property`,
      entityId,
      message: `"${b.property}" is not in style vocabulary ${styleVocabulary.version}.`,
    })
    return
  }
  if (b.keyword !== undefined) {
    // Keyword properties take only keywords; other properties may declare keywords too.
    if (!def.keywords?.includes(b.keyword)) {
      ctx.report({
        code: "SG-C009",
        path,
        pointer: `${at}/keyword`,
        entityId,
        expected: def.keywords?.length ? def.keywords.join(" | ") : `${def.valueType} token`,
        observed: b.keyword,
        message: `Keyword "${b.keyword}" is not allowed for ${b.property}.`,
      })
    }
    return
  }
  const token = ctx.tokens.get(b.token!)
  if (!token) {
    ctx.report({ code: "SG-C010", path, pointer: `${at}/token`, entityId, message: `Unknown token "${b.token}".` })
  } else if (def.valueType !== token.value.type && !(def.unitless && token.value.type === "number")) {
    ctx.report({
      code: "SG-C009",
      path,
      pointer: `${at}/token`,
      entityId,
      expected: def.valueType,
      observed: token.value.type,
      message: `${b.property} takes a ${def.valueType}; "${b.token}" is a ${token.value.type} token.`,
    })
  }
}
