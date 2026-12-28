// Component, subcomponent and pattern semantics. Contracts stay platform-independent:
// nothing here knows about React, CSS or Figma names.

import type { Component, Pattern } from "@shadgentic/contracts"
import type { Clause, Domains, Limits, Normalizable, Value } from "../conditions.ts"
import type { RuleContext } from "../context.ts"
import { checkBindings, type ConditionScope } from "./bindings.ts"

type ComponentDoc = Component.ShadgenticComponentContract
type PatternDoc = Pattern.ShadgenticPatternContract
type Condition = Component.Condition

const CONTEXT_AXIS_KINDS = new Set(["color-mode", "context", "token-mode"])

export function checkComponents(ctx: RuleContext, limits: Limits): void {
  for (const [id, { value: doc, path }] of ctx.components) checkComponent(ctx, id, doc, path, limits)
  for (const [id, { value: doc, path }] of ctx.patterns) checkPattern(ctx, id, doc, path, limits)
}

function checkComponent(ctx: RuleContext, id: string, doc: ComponentDoc, path: string, limits: Limits) {
  const report = (code: Parameters<RuleContext["report"]>[0]["code"], pointer: string, message: string, extra = {}) =>
    ctx.report({ code, path, pointer, entityId: id, message, ...extra })

  checkLocalIds(ctx, id, path, [
    ["props", doc.props],
    ["parts", doc.parts],
    ["states", doc.states],
    ["tokenBindings", doc.tokenBindings],
    ["rules", doc.rules],
    ["accessibility", doc.accessibility],
  ])

  const props = new Map((doc.props ?? []).map((p) => [p.id, p]))
  const parts = new Map(doc.parts.map((p) => [p.id, p]))
  const states = new Map((doc.states ?? []).map((s) => [s.id, s]))

  doc.props?.forEach((p, i) => {
    const at = `/props/${i}`
    if (p.default !== undefined && !defaultFits(p, p.default)) {
      report("SG-C002", `${at}/default`, `Default ${JSON.stringify(p.default)} is not valid for ${p.type} prop "${p.id}".`)
    }
    if (p.origin === "extension" && !p.approval) {
      report("SG-C003", at, `Extension prop "${p.id}" needs approval evidence; upstream API is preserved by default.`)
    }
  })

  doc.states?.forEach((s, i) => {
    if (!s.derivedFrom) return
    const prop = props.get(s.derivedFrom.prop)
    if (!prop) return report("SG-C004", `/states/${i}/derivedFrom/prop`, `Unknown prop "${s.derivedFrom.prop}".`)
    const domain = propDomain(prop)
    if (!domain || s.derivedFrom.in.some((v) => !domain.includes(v))) {
      report("SG-C011", `/states/${i}/derivedFrom`, `State "${s.id}" derives from values that prop "${prop.id}" cannot take.`)
    }
  })

  doc.exclusions?.forEach((ex, i) => {
    ex.states.forEach((s, j) => {
      if (!states.has(s)) report("SG-C004", `/exclusions/${i}/states/${j}`, `Unknown state "${s}".`)
    })
    if (ex.evidence.verification === "unverified") {
      report("SG-C014", `/exclusions/${i}/evidence`, `Exclusion of ${ex.states.join(" + ")} relies on unverified upstream evidence.`)
    }
  })

  const contexts = checkContexts(ctx, id, path, doc.contexts)

  doc.parts.forEach((p, i) => {
    p.accepts?.forEach((c, j) => {
      if (!ctx.components.has(c)) report("SG-C005", `/parts/${i}/accepts/${j}`, `Unknown component "${c}".`)
    })
  })

  if (doc.kind === "component") {
    doc.subcomponents?.forEach((s, i) => {
      const child = ctx.components.get(s.component)
      if (!parts.has(s.placement)) report("SG-C004", `/subcomponents/${i}/placement`, `Unknown part "${s.placement}".`)
      if (!child) return report("SG-C005", `/subcomponents/${i}/component`, `Unknown component "${s.component}".`)
      if (child.value.kind !== "subcomponent" || child.value.parent !== id) {
        report("SG-C006", `/subcomponents/${i}/component`, `"${s.component}" does not declare "${id}" as its parent.`)
      }
    })
  } else {
    const parent = ctx.components.get(doc.parent!)
    if (!id.startsWith(`${doc.parent}.`)) {
      report("SG-C007", "/id", `Subcomponent id must extend its parent id "${doc.parent}".`)
    }
    if (!parent) report("SG-C005", "/parent", `Unknown parent component "${doc.parent}".`)
    else if (!parent.value.subcomponents?.some((s) => s.component === id)) {
      report("SG-C006", "/parent", `Parent "${doc.parent}" does not list "${id}" as a subcomponent.`)
    }
  }

  const scope = componentScope(ctx, id, path, doc, props, parts, states, contexts)
  doc.rules?.forEach((r, i) => {
    if (r.when) scope.toNormalizable(r.when, `/rules/${i}/when`)
    const ref = "partPresent" in r.require ? r.require.partPresent : "partAbsent" in r.require ? r.require.partAbsent : undefined
    if (ref !== undefined && !parts.has(ref)) report("SG-C004", `/rules/${i}/require`, `Unknown part "${ref}".`)
  })

  checkBindings(
    ctx,
    {
      id,
      path,
      pointer: "",
      bindings: doc.tokenBindings ?? [],
      required: doc.required ?? [],
      parts: new Set(parts.keys()),
      scope,
    },
    limits,
  )
}

function checkPattern(ctx: RuleContext, id: string, doc: PatternDoc, path: string, limits: Limits) {
  checkLocalIds(ctx, id, path, [
    ["regions", doc.regions],
    ["parts", doc.parts],
    ["layouts", doc.layouts],
    ["tokenBindings", doc.tokenBindings],
  ])
  const used = new Set<string>()
  doc.uses.forEach((u, i) => {
    used.add(u.contract)
    const target = ctx.components.get(u.contract) ?? ctx.patterns.get(u.contract)
    if (!target) {
      ctx.report({ code: "SG-N001", path, pointer: `/uses/${i}/contract`, entityId: id, message: `Unknown contract "${u.contract}".` })
    } else if (!satisfies(target.value.version, u.range)) {
      ctx.report({
        code: "SG-N002",
        path,
        pointer: `/uses/${i}/range`,
        entityId: id,
        expected: u.range,
        observed: target.value.version,
        message: `"${u.contract}" is at ${target.value.version}, outside ${u.range}.`,
      })
    }
  })
  const regions = new Set(doc.regions.map((r) => r.id))
  doc.regions.forEach((r, i) =>
    r.accepts.forEach((c, j) => {
      if (!used.has(c)) {
        ctx.report({ code: "SG-N003", path, pointer: `/regions/${i}/accepts/${j}`, entityId: id, message: `"${c}" is not declared in uses.` })
      }
    }),
  )
  checkPatternParts(ctx, id, doc, path, used)
  const contexts = checkContexts(ctx, id, path, doc.contexts)
  const scope = patternScope(ctx, id, path, contexts)
  doc.layouts?.forEach((l, i) => {
    if (!regions.has(l.region)) {
      ctx.report({ code: "SG-C004", path, pointer: `/layouts/${i}/region`, entityId: id, message: `Unknown region "${l.region}".` })
    }
    if (l.when) scope.toNormalizable(l.when, `/layouts/${i}/when`)
  })
  checkBindings(
    ctx,
    { id, path, pointer: "", bindings: doc.tokenBindings ?? [], required: doc.required ?? [], parts: new Set([...regions, ...(doc.parts ?? []).map((p) => p.id)]), scope },
    limits,
  )
}

/**
 * Pattern-owned parts (ADR S6-101, docs/specs/pattern-parts.md): parents form a tree of parts and
 * regions (a part may name itself to nest; a region's parent is a part; a content part has no
 * children); a part depicts only a used component; token bindings name a non-depicting part and
 * never a component-tier token. The token rules apply to documents that declare parts (schemaVersion
 * 0.1.1); documents without parts keep today's behaviour (maintainer decision, 2026-12-09).
 */
function checkPatternParts(ctx: RuleContext, id: string, doc: PatternDoc, path: string, used: ReadonlySet<string>) {
  const parts = new Map((doc.parts ?? []).map((p) => [p.id, p]))
  const regions = new Set(doc.regions.map((r) => r.id))
  const report = (code: "SG-N004" | "SG-N005" | "SG-N006", pointer: string, message: string) => ctx.report({ code, path, pointer, entityId: id, message })
  const parentOf = new Map<string, string>()
  doc.parts?.forEach((p, i) => {
    if (p.depicts !== undefined && !used.has(p.depicts)) report("SG-N005", `/parts/${i}/depicts`, `"${p.depicts}" is not declared in uses.`)
    if (p.parent === undefined || p.parent === p.id) return
    const parent = parts.get(p.parent)
    if (!parent && !regions.has(p.parent)) report("SG-N004", `/parts/${i}/parent`, `Unknown part or region "${p.parent}".`)
    else if (parent?.role === "content") report("SG-N004", `/parts/${i}/parent`, `"${p.parent}" is a content part and holds no parts.`)
    else if (parent) parentOf.set(p.id, p.parent)
  })
  doc.regions.forEach((r, i) => {
    if (r.parent === undefined) return
    const parent = parts.get(r.parent)
    if (!parent) report("SG-N004", `/regions/${i}/parent`, regions.has(r.parent) ? `"${r.parent}" is a region; a region's parent is a part.` : `Unknown part "${r.parent}".`)
    else if (parent.role === "content") report("SG-N004", `/regions/${i}/parent`, `"${r.parent}" is a content part and holds no regions.`)
  })
  doc.parts?.forEach((p, i) => {
    const seen = new Set([p.id])
    for (let at = parentOf.get(p.id); at !== undefined; at = parentOf.get(at)) {
      if (seen.has(at)) {
        report("SG-N004", `/parts/${i}/parent`, `The parents of "${p.id}" form a cycle.`)
        break
      }
      seen.add(at)
    }
  })
  if (!doc.parts) return
  doc.tokenBindings?.forEach((b, i) => {
    const at = `/tokenBindings/${i}`
    if (regions.has(b.part)) report("SG-N006", `${at}/part`, `"${b.part}" is a region; bind tokens to a pattern part.`)
    else if (parts.get(b.part)?.depicts) report("SG-N006", `${at}/part`, `"${b.part}" depicts ${parts.get(b.part)!.depicts}, which owns its appearance.`)
    if (b.token !== undefined && ctx.tokens.get(b.token)?.value.tier === "component") report("SG-N006", `${at}/token`, `"${b.token}" is a component token; a pattern part binds semantic or primitive tokens only.`)
  })
}

/**
 * Condition scope of a component, for reuse by bindings. Reports problems at `path` under
 * `reportId`. Contexts the component cannot use are left out silently; component rules
 * report them.
 */
export function componentConditionScope(ctx: RuleContext, doc: ComponentDoc, path: string, reportId: string): ConditionScope {
  const props = new Map((doc.props ?? []).map((p) => [p.id, p]))
  const parts = new Map(doc.parts.map((p) => [p.id, p]))
  const states = new Map((doc.states ?? []).map((s) => [s.id, s]))
  const contexts = new Set((doc.contexts ?? []).filter((a) => CONTEXT_AXIS_KINDS.has(ctx.axes.get(a)?.value.kind ?? "")))
  return componentScope(ctx, reportId, path, doc, props, parts, states, contexts)
}

function checkLocalIds(ctx: RuleContext, id: string, path: string, lists: [string, { id: string }[] | undefined][]) {
  const seen = new Set<string>()
  for (const [name, list] of lists) {
    list?.forEach((item, i) => {
      if (seen.has(item.id)) {
        ctx.report({ code: "SG-C001", path, pointer: `/${name}/${i}/id`, entityId: id, message: `Local id "${item.id}" is already used.` })
      }
      seen.add(item.id)
    })
  }
}

function checkContexts(ctx: RuleContext, id: string, path: string, contexts: string[] | undefined): Set<string> {
  const ok = new Set<string>()
  contexts?.forEach((axisId, i) => {
    const axis = ctx.axes.get(axisId)
    if (!axis || !CONTEXT_AXIS_KINDS.has(axis.value.kind)) {
      ctx.report({
        code: "SG-C012",
        path,
        pointer: `/contexts/${i}`,
        entityId: id,
        message: axis ? `"${axisId}" is an ${axis.value.kind} axis and cannot be a context.` : `Unknown axis "${axisId}".`,
      })
    } else ok.add(axisId)
  })
  return ok
}

type Prop = NonNullable<ComponentDoc["props"]>[number]
type Part = ComponentDoc["parts"][number]
type State = NonNullable<ComponentDoc["states"]>[number]

export function propDomain(p: Prop): Value[] | undefined {
  if (p.type === "enum") return [...p.values!]
  if (p.type === "boolean") return [true, false]
  return undefined
}

function defaultFits(p: Prop, d: string | boolean | number): boolean {
  switch (p.type) {
    case "enum":
      return typeof d === "string" && p.values!.includes(d)
    case "boolean":
      return typeof d === "boolean"
    case "number":
      return typeof d === "number"
    case "string":
      return typeof d === "string"
    default:
      return false
  }
}

function axisDomains(ctx: RuleContext, contexts: Set<string>, domains: Map<string, Value[]>) {
  for (const axisId of contexts) domains.set(`context:${axisId}`, ctx.axes.get(axisId)!.value.values.map((v) => v.id))
}

function componentScope(
  ctx: RuleContext,
  id: string,
  path: string,
  doc: ComponentDoc,
  props: Map<string, Prop>,
  parts: Map<string, Part>,
  states: Map<string, State>,
  contexts: Set<string>,
): ConditionScope {
  const domains = new Map<string, Value[]>()
  for (const p of props.values()) {
    const d = propDomain(p)
    if (d) domains.set(`prop:${p.id}`, d)
  }
  for (const s of states.values()) if (s.kind !== "derived") domains.set(`state:${s.id}`, [true, false])
  for (const p of parts.values()) domains.set(`part:${p.id}`, p.cardinality === "1" || p.cardinality === "1..n" ? [true] : [true, false])
  axisDomains(ctx, contexts, domains)

  const stateAtom = (sid: string): Normalizable | undefined => {
    const s = states.get(sid)
    if (!s) return undefined
    if (s.derivedFrom) return { atom: { key: `prop:${s.derivedFrom.prop}`, allowed: new Set(s.derivedFrom.in) } }
    return { atom: { key: `state:${sid}`, allowed: new Set([true]) } }
  }

  const exclusions: Clause[] = []
  for (const ex of doc.exclusions ?? []) {
    const clause = new Map<string, Set<Value>>()
    let valid = true
    for (const sid of ex.states) {
      const atom = stateAtom(sid)
      if (!atom || !("atom" in atom)) {
        valid = false
        break
      }
      const prior = clause.get(atom.atom.key)
      clause.set(atom.atom.key, prior ? new Set([...prior].filter((v) => atom.atom.allowed.has(v))) : new Set(atom.atom.allowed))
    }
    if (valid) exclusions.push(clause)
  }

  return makeScope(ctx, id, path, domains, exclusions, (c, at, fail) => {
    if ("prop" in c) {
      const prop = props.get(c.prop)
      if (!prop) return fail("SG-P001", `Unknown prop "${c.prop}".`)
      const d = domains.get(`prop:${c.prop}`)
      if (!d) return fail("SG-P002", `${prop.type} prop "${c.prop}" cannot be used in conditions.`)
      const bad = c.in.find((v) => !d.includes(v))
      if (bad !== undefined) return fail("SG-P002", `${JSON.stringify(bad)} is not a value of "${c.prop}".`, `${at}/in`)
      return { atom: { key: `prop:${c.prop}`, allowed: new Set(c.in) } }
    }
    if ("state" in c) return stateAtom(c.state) ?? fail("SG-P001", `Unknown state "${c.state}".`)
    if ("part" in c) {
      const d = domains.get(`part:${c.part}`)
      if (!d) return fail("SG-P001", `Unknown part "${c.part}".`)
      if (!d.includes(c.present)) return fail("SG-P002", `Part "${c.part}" is always present.`, `${at}/present`)
      return { atom: { key: `part:${c.part}`, allowed: new Set([c.present]) } }
    }
    return undefined
  })
}

function patternScope(ctx: RuleContext, id: string, path: string, contexts: Set<string>): ConditionScope {
  const domains = new Map<string, Value[]>()
  axisDomains(ctx, contexts, domains)
  return makeScope(ctx, id, path, domains, [], (_c, _at, fail) => fail("SG-P001", "Patterns can only use context conditions."))
}

type Fail = (code: "SG-P001" | "SG-P002", message: string, pointer?: string) => undefined

/** Builds a scope with shared handling for all/any/not and context atoms. */
function makeScope(
  ctx: RuleContext,
  id: string,
  path: string,
  domains: Domains,
  exclusions: Clause[],
  atom: (c: Condition, at: string, fail: Fail) => Normalizable | undefined,
): ConditionScope {
  const toNormalizable = (c: Condition, at: string): Normalizable | undefined => {
    const fail: Fail = (code, message, pointer = at) => {
      ctx.report({ code, path, pointer, entityId: id, message })
      return undefined
    }
    if ("all" in c || "any" in c) {
      const list = "all" in c ? c.all : c.any
      const children = list.map((x, i) => toNormalizable(x, `${at}/${"all" in c ? "all" : "any"}/${i}`))
      if (children.some((x) => x === undefined)) return undefined
      return "all" in c ? { all: children as Normalizable[] } : { any: children as Normalizable[] }
    }
    if ("not" in c) {
      const inner = toNormalizable(c.not, `${at}/not`)
      return inner && { not: inner }
    }
    if ("context" in c) {
      const d = domains.get(`context:${c.context}`)
      if (!d) return fail("SG-P001", `Context "${c.context}" is not declared in contexts.`)
      const bad = c.in.find((v) => !d.includes(v))
      if (bad !== undefined) return fail("SG-P002", `"${bad}" is not a value of "${c.context}".`, `${at}/in`)
      return { atom: { key: `context:${c.context}`, allowed: new Set(c.in) } }
    }
    return atom(c, at, fail)
  }
  return { domains, exclusions, toNormalizable }
}

/** Minimal semver range check for exact, caret and tilde ranges (common.schema.json#/$defs/versionRange). */
export function satisfies(version: string, range: string): boolean {
  const parse = (v: string) => v.replace(/^[\^~]/, "").split("-")[0]!.split(".").map(Number) as [number, number, number]
  const [a, b, c] = parse(version)
  const [x, y, z] = parse(range)
  // Prerelease versions never satisfy a range in contracts 0.1.
  if (version.includes("-")) return false
  const atLeast = a > x || (a === x && (b > y || (b === y && c >= z)))
  if (range.startsWith("^")) return atLeast && a === x && (x > 0 || b === y)
  if (range.startsWith("~")) return atLeast && a === x && b === y
  return a === x && b === y && c === z
}
