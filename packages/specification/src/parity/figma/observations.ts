// Figma observations as canonical assignments (ADR S6-14). Figma is not enumerated like code:
// each observation is one captured variant, decoded through the Figma binding's property
// mappings, in each value of the variable-mode contexts and each combination of the boolean
// slot properties that the variant actually wires to a layer. Observed dimensions (variant
// options) and inferred dimensions (variable modes, boolean slots) are reported separately;
// canonical assignments that no observation represents are never claimed.
//
// Decoding, all from the binding:
//   VARIANT + target.prop (value-map)          canonical prop value
//   VARIANT + target.states (state-as-variant) active canonical states; the rest option has none
//   VARIANT + target.context (value-map)       canonical context value
//   VARIANT option listed in platformOnly       a simulation only when the adapter names its
//                                               canonical states (by deviation); otherwise an
//                                               unsupported observation (not compared)
//   BOOLEAN + target.partPresent                part presence, inferred both ways when a layer of
//                                               the variant references the property; else absent
//   TEXT content-sample                         content; not enumerated
//   anatomy (binding)                           layer of each mapped part, and presence of an
//                                               optional part no binding property controls
// States without a mapping are inactive (listed with the binding's notRepresented reason);
// contexts without one are fixed at their first value (listed); optional parts without one are
// assumed present (listed). Props without a mapping are undefined: a condition over them is
// unsupported, unless the set's binding entry holds the prop at one declared value (fixedProps,
// with a reason; ADR S6-94): every observation of that set then carries the value, reported as
// fixed, never as observed.

import { componentConditions, type ConditionValue } from "@shadgentic/validation"
import type { CanonicalAssignment } from "../enumeration.ts"
import { anatomyMapping, type PartResolution, type ResolutionStatus } from "./anatomy.ts"

type Obj = Record<string, any>

export interface FigmaSet {
  /** The binding's component entry for this set. */
  entry: Obj
  /** The normalized component snapshot of the set. */
  snapshot: Obj
  /** sha256 of the snapshot file, to check the anatomy mappings' snapshot verification evidence. */
  snapshotDigest?: string
}

export interface ObservationOptions {
  /** Canonical states a platform-only option simulates, by the deviation that approves it. */
  simulations?: Readonly<Record<string, readonly string[]>>
}

export interface Observation {
  set: string
  variant: Obj
  assignment: CanonicalAssignment
  /** Variant options that select canonical states (labels). */
  stateOptions: string[]
  /** The variables this set's observations define; one shared array per set. */
  variableKeys: readonly string[]
  /** The layer of each part the binding's anatomy resolves in this variant (shared per variant). */
  layers: ReadonlyMap<string, Obj>
}

/** Anatomy results of one set: per part and status, the variants (count and first examples). */
export interface AnatomyScope {
  set: string
  parts: string[]
  results: { part: string; status: ResolutionStatus; variants: number; examples: string[]; candidates?: string[][] }[]
  /** Per mapped part: whether its snapshot verification evidence matches the snapshot evaluated. */
  verification: { part: string; status: string; evidence: "current" | "stale" | "unchecked" | "other" }[]
}

export interface ObservationScope {
  sets: { name: string; variants: number; observedVariants: number; completeness: Obj }[]
  /** Inferred: every variant is observed in each value of these contexts (variable modes). */
  modes: { axis: string; values: string[] }[]
  /** Inferred: boolean properties controlling part presence. */
  booleans: { set: string; property: string; part: string }[]
  /** Observed: variant options deciding part presence. */
  variantParts: { set: string; property: string; part: string }[]
  simulations: { set: string; property: string; option: string; states: string[]; deviation: string; status: string }[]
  unsupportedObservations: { set: string; property: string; option: string; variants: number; reason: string }[]
  /**
   * Variant properties the binding does not map: options declared platform-only are unsupported
   * observations; the other options are observed as the canonical rendering (an assumption).
   */
  platformProperties: { set: string; property: string; observed: string[]; platformOnly: string[] }[]
  inactiveStates: { state: string; reason: string }[]
  /** Contract enum props a set's binding entry holds at one declared value (ADR S6-94). */
  fixedProps: { set: string; prop: string; value: string; reason: string }[]
  fixedContexts: { axis: string; value: string; reason: string }[]
  assumedPresent: string[]
  unenumeratedProps: string[]
  /** Props a TEXT property carries as a content sample (not enumerated). */
  contentProps: string[]
  anatomy: AnatomyScope[]
  /** Observed: canonical values decoded from captured variant options. */
  observed: { props: { prop: string; values: string[] }[]; states: string[]; contexts: { axis: string; values: string[] }[] }
  assignments: number
}

const local = (id: string) => id.slice(id.lastIndexOf(".") + 1)

export function figmaObservations(component: Obj, configuration: Obj, figmaBinding: Obj, sets: readonly FigmaSet[], options: ObservationOptions = {}) {
  if (!sets.length) throw new Error(`${component.id}: no Figma component set.`)
  const axes = new Map((configuration.axes as Obj[]).map((a) => [a.id, a]))
  const contexts = (component.contexts ?? []) as string[]
  const stateDefs = (component.states ?? []) as Obj[]
  const partDefs = (component.parts ?? []) as Obj[]
  const required = new Set(partDefs.filter((p) => p.cardinality === "1" || p.cardinality === "1..n").map((p) => p.id as string))
  const notRepresented = new Map(sets.flatMap((s) => ((s.entry.notRepresented ?? []) as Obj[]).map((n) => [n.ref as string, n.reason as string])))
  // Deviations are declared at binding level or on the component entry.
  const deviations = new Map([...((figmaBinding.deviations ?? []) as Obj[]), ...sets.flatMap((s) => (s.entry.deviations ?? []) as Obj[])].map((d) => [d.id as string, d]))
  const modes = ((figmaBinding.modes ?? []) as Obj[]).filter((m) => contexts.includes(m.axis)).map((m) => ({ axis: m.axis as string, values: Object.keys(m.values) }))

  const scope: ObservationScope = { sets: [], modes, booleans: [], variantParts: [], simulations: [], unsupportedObservations: [], platformProperties: [], inactiveStates: [], fixedProps: [], fixedContexts: [], assumedPresent: [], unenumeratedProps: [], contentProps: [], anatomy: [], observed: { props: [], states: [], contexts: [] }, assignments: 0 }
  const conditions = componentConditions(component, configuration)
  const mappedStates = new Set<string>()
  const mappedContexts = new Set<string>(modes.map((m) => m.axis))
    const mappedProps = new Set<string>()

  // Per set: decoders for variant properties and the boolean slots.
  const decoders = sets.map(({ entry, snapshot, snapshotDigest }) => {
    const set = entry.set.name as string
    const variantMaps: { name: string; decode: (option: string) => { props?: [string, string][]; states?: string[]; context?: [string, string]; part?: [string, boolean]; simulated?: boolean } | undefined; states: boolean }[] = []
    const booleans: { name: string; part: string }[] = []
    const setProps = new Set<string>()
    for (const p of (entry.properties ?? []) as Obj[]) {
      const { name, type } = p.figma
      const t = p.target
      if (type === "VARIANT") {
        // Every platform value of a pair decodes to its canonical value (one-to-many pairs).
        const byOption = new Map(((p.values ?? []) as Obj[]).flatMap((v) => (v.platform as unknown[]).map((o) => [o, v.canonical as unknown[]] as const)))
        if (t.prop) {
          mappedProps.add(t.prop)
          setProps.add(t.prop)
          variantMaps.push({ name, states: false, decode: (o) => (byOption.has(o) ? { props: [[t.prop, byOption.get(o)![0] as string]] } : undefined) })
        } else if (t.states) {
          for (const s of t.states) mappedStates.add(s)
          const rest = p.transform?.params?.rest
          const simulated = new Map<string, string[]>()
          for (const po of ((entry.platformOnly ?? []) as Obj[]).filter((x) => x.property === name)) {
            const states = options.simulations?.[po.deviation]
            if (!states) continue
            for (const s of states) mappedStates.add(s)
            simulated.set(po.option, [...states])
            scope.simulations.push({ set, property: name, option: po.option, states: [...states], deviation: po.deviation, status: deviations.get(po.deviation)?.status ?? "missing" })
          }
          variantMaps.push({ name, states: true, decode: (o) => (o === rest ? { states: [] } : byOption.has(o) ? { states: byOption.get(o) as string[] } : simulated.has(o) ? { states: simulated.get(o)!, simulated: true } : undefined) })
        } else if (t.partPresent) {
          // Part presence as a variant option (for example Show Icon = true | false): observed.
          if (!scope.variantParts.some((x) => x.set === set && x.part === t.partPresent)) scope.variantParts.push({ set, property: name, part: t.partPresent })
          variantMaps.push({ name, states: false, decode: (o) => (byOption.has(o) ? { part: [t.partPresent, byOption.get(o)![0] === true] } : undefined) })
        } else if (t.context) {
          mappedContexts.add(t.context)
          variantMaps.push({ name, states: false, decode: (o) => (byOption.has(o) ? { context: [t.context, byOption.get(o)![0] as string] } : undefined) })
        } else throw new Error(`${set}: unsupported mapping target ${JSON.stringify(t)} for ${name}.`)
      } else if (type === "BOOLEAN" && t.partPresent) {
        booleans.push({ name, part: t.partPresent })
        scope.booleans.push({ set, property: name, part: t.partPresent })
      } else if (type === "TEXT" && t.prop) {
        // Content samples are not enumerated.
        if (!scope.contentProps.includes(t.prop)) scope.contentProps.push(t.prop)
      } else throw new Error(`${set}: unsupported ${type} mapping ${JSON.stringify(t)} for ${name}.`)
    }
    // Props the set holds at one declared value (ADR S6-94): decoded in every variant, not observed.
    const fixed = new Map<string, string>()
    for (const f of (entry.fixedProps ?? []) as Obj[]) {
      const def = ((component.props ?? []) as Obj[]).find((x) => x.id === f.prop)
      if (def?.type !== "enum") throw new Error(`${set}: fixed ${f.prop} is not an enum prop of ${component.id}.`)
      if (!(def.values as string[]).includes(f.value)) throw new Error(`${set}: fixed ${f.prop}=${f.value} is not a declared value.`)
      if (setProps.has(f.prop)) throw new Error(`${set}: ${f.prop} is both mapped and fixed.`)
      if (fixed.has(f.prop)) throw new Error(`${set}: ${f.prop} is fixed twice.`)
      fixed.set(f.prop, f.value)
      mappedProps.add(f.prop)
      scope.fixedProps.push({ set, prop: f.prop, value: f.value, reason: f.reason })
    }
    const anatomy = anatomyMapping(entry, conditions)
    const verification = ((entry.anatomy ?? []) as Obj[]).map((a) => {
      const e = a.verification?.evidence
      const evidence = e?.kind !== "snapshot" ? "other" : snapshotDigest === undefined ? "unchecked" : e.digest === `sha256:${snapshotDigest}` ? "current" : "stale"
      return { part: a.part as string, status: a.verification?.status as string, evidence } as AnatomyScope["verification"][number]
    })
    // Variant properties of the snapshot that no binding mapping decodes.
    const mapped = new Set(((entry.properties ?? []) as Obj[]).map((p) => p.figma.name as string))
    const platformOnlyReason = new Map(((entry.platformOnly ?? []) as Obj[]).filter((po) => po.option !== undefined).map((po) => [`${po.property}=${po.option}`, po.reason as string]))
    const unmapped = Object.entries((snapshot.componentSet?.properties ?? {}) as Obj)
      .filter(([name, def]) => def.type === "VARIANT" && !mapped.has(name))
      .map(([name, def]) => ({ name, options: def.variantOptions as string[] }))
    for (const u of unmapped) {
      const platformOnly = u.options.filter((o) => platformOnlyReason.has(`${u.name}=${o}`))
      if (!platformOnly.length) throw new Error(`${set}: variant property ${u.name} is neither mapped nor declared platform-only.`)
      scope.platformProperties.push({ set, property: u.name, observed: u.options.filter((o) => !platformOnlyReason.has(`${u.name}=${o}`)), platformOnly })
    }
    return { set, snapshot, variantMaps, booleans, fixed, partsByMask: [] as Map<string, boolean>[], anatomy, verification, unmapped, platformOnlyReason }
  })

  for (const s of stateDefs) if (!mappedStates.has(s.id)) scope.inactiveStates.push({ state: s.id, reason: notRepresented.get(s.id) ?? "unmapped" })
  for (const axis of contexts) {
    if (mappedContexts.has(axis)) continue
    const value = (axes.get(axis)?.values as Obj[] | undefined)?.[0]?.id
    if (!value) throw new Error(`Unknown context axis ${axis}.`)
    scope.fixedContexts.push({ axis, value, reason: notRepresented.has(axis) ? `not represented (${notRepresented.get(axis)})` : "unmapped" })
  }
  const derivedSources = new Set(stateDefs.flatMap((s) => (s.derivedFrom ? [s.derivedFrom.prop as string] : [])))
  scope.unenumeratedProps = ((component.props ?? []) as Obj[]).map((p) => p.id as string).filter((id) => !mappedProps.has(id) && !derivedSources.has(id))

  const observations: Observation[] = []
  const seenProps = new Map<string, Set<string>>()
  const seenStates = new Set<string>()
  const seenContexts = new Map<string, Set<string>>()
  const anatomyTally = new Map<string, Map<string, AnatomyScope["results"][number]>>()
  const tally = (set: string, r: PartResolution, variant: Obj) => {
    const bySet = anatomyTally.get(set) ?? new Map()
    anatomyTally.set(set, bySet)
    const key = `${r.part}\u0000${r.status}`
    const t = bySet.get(key) ?? { part: r.part, status: r.status, variants: 0, examples: [] as string[] }
    t.variants++
    // The first three labels in sorted order: independent of snapshot variant order.
    t.examples = [...t.examples, Object.values(variant.props as Obj).join("/")].sort().slice(0, 3)
    if (r.candidates && !t.candidates) t.candidates = r.candidates
    bySet.set(key, t)
  }
  const modeTuples = product(modes.map((m) => m.values))
  for (const d of decoders) {
    let observed = 0
    let variableKeys: string[] | undefined
    const unsupported = new Map<string, { property: string; option: string; variants: number; reason?: string }>()
    for (const variant of d.snapshot.variants as Obj[]) {
      const props = new Map<string, string>()
      const variantParts = new Map<string, boolean>()
      const active = new Set<string>()
      const contextValues = new Map<string, string>()
      const stateOptions: string[] = []
      let supported = true
      for (const u of d.unmapped) {
        const option = variant.props[u.name]
        const reason = d.platformOnlyReason.get(`${u.name}=${option}`)
        if (reason === undefined) continue
        supported = false
        const key = `${u.name}=${option}`
        const x = unsupported.get(key) ?? { property: u.name, option, variants: 0, reason: `platform-only option: ${reason}` }
        x.variants++
        unsupported.set(key, x)
      }
      for (const m of d.variantMaps) {
        const option = variant.props[m.name]
        const decoded = option === undefined ? undefined : m.decode(option)
        if (!decoded) {
          supported = false
          const key = `${m.name}=${option}`
          const u = unsupported.get(key) ?? { property: m.name, option, variants: 0 }
          u.variants++
          unsupported.set(key, u)
          continue
        }
        for (const [k, v] of decoded.props ?? []) props.set(k, v)
        for (const s of decoded.states ?? []) active.add(s)
        // Simulated options show states; they do not observe them.
        if (!decoded.simulated) for (const s of decoded.states ?? []) seenStates.add(s)
        if (decoded.context) contextValues.set(decoded.context[0], decoded.context[1])
        if (decoded.part) variantParts.set(decoded.part[0], decoded.part[1])
        if (m.states) stateOptions.push(option)
      }
      if (!supported) continue
      observed++
      for (const [k, v] of props) (seenProps.get(k) ?? seenProps.set(k, new Set()).get(k)!).add(v)
      for (const [k, v] of d.fixed) props.set(k, v)
      for (const [k, v] of contextValues) (seenContexts.get(k) ?? seenContexts.set(k, new Set()).get(k)!).add(v)
      // Anatomy: decoded props, states and variant contexts (variable modes are not per variant).
      const variantVars = new Map<string, ConditionValue>([...props].map(([k, v]) => [`prop:${k}`, v]))
      for (const sd of stateDefs) {
        if (!sd.derivedFrom) variantVars.set(`state:${sd.id}`, active.has(sd.id))
        else if (sd.derivedFrom.in.length === 1) variantVars.set(`prop:${sd.derivedFrom.prop}`, active.has(sd.id) ? sd.derivedFrom.in[0] : !sd.derivedFrom.in[0])
      }
      for (const [k, v] of contextValues) variantVars.set(`context:${k}`, v)
      for (const [k, v] of variantParts) variantVars.set(`part:${k}`, v)
      const { layers, results } = d.anatomy.resolve(variant, variantVars)
      for (const r of results) tally(d.set, r, variant)
      // Boolean slots act only when one of the variant's layers references them.
      // Any captured layer, at any depth (frame children are captured recursively since 6b-3).
      const refs = (nodes: Obj[] | undefined, name: string): boolean => (nodes ?? []).some((c) => String(c.propertyRefs?.visible ?? "").startsWith(`${name}#`) || refs(c.children, name))
      const wired = d.booleans.map((b) => refs(variant.children as Obj[], b.name))
      // Shared across this variant's observations; parts maps are shared per slot mask.
      const states = new Set(stateDefs.map((s) => s.id as string).filter((id) => active.has(id)))
      for (const modeValues of modeTuples) {
        const ctx = new Map<string, string>()
        for (const axis of contexts) {
          const mi = modes.findIndex((m) => m.axis === axis)
          const value = mi >= 0 ? modeValues[mi]! : contextValues.get(axis) ?? scope.fixedContexts.find((f) => f.axis === axis)?.value
          if (value !== undefined) ctx.set(axis, value)
        }
        for (let mask = 0; mask < 1 << d.booleans.length; mask++) {
          if (d.booleans.some((_, i) => mask & (1 << i) && !wired[i])) continue
          const maskParts = (d.partsByMask[mask] ??= new Map(d.booleans.map((b, i) => [b.part, Boolean(mask & (1 << i))])))
          const parts = variantParts.size ? new Map([...maskParts, ...variantParts]) : maskParts
          const variables = new Map<string, ConditionValue>()
          for (const [k, v] of props) variables.set(`prop:${k}`, v)
          for (const s of stateDefs) {
            const on = states.has(s.id)
            if (!s.derivedFrom) variables.set(`state:${s.id}`, on)
            else {
              const allowed = s.derivedFrom.in as ConditionValue[]
              if (allowed.length !== 1 || typeof allowed[0] !== "boolean") throw new Error(`Derived state ${s.id} needs a single boolean value.`)
              variables.set(`prop:${s.derivedFrom.prop}`, on ? allowed[0] : !allowed[0])
            }
          }
          for (const p of partDefs) {
            const id = p.id as string
            let present: boolean
            if (required.has(id)) present = true
            else if (parts.has(id)) present = parts.get(id)!
            else if (d.anatomy.parts.has(id)) present = layers.has(id)
            else {
              if (!scope.assumedPresent.includes(id)) scope.assumedPresent.push(id)
              present = true
            }
            variables.set(`part:${id}`, present)
          }
          for (const [axis, v] of ctx) variables.set(`context:${axis}`, v)
          // Every observation of a set sets the same variables in the same order (fully decoded variants only).
          variableKeys ??= [...variables.keys()]
          if (variables.size !== variableKeys.length) throw new Error(`${d.set}: observations define different variables.`)
          observations.push({ set: d.set, variant, stateOptions, variableKeys, layers, assignment: { props, contexts: ctx, parts, states, variables } })
        }
      }
    }
    // Binding property order, then option order in the set: independent of snapshot variant order.
    const optionOrder = (u: { property: string; option: string }) => [d.variantMaps.findIndex((m) => m.name === u.property), ((d.snapshot.componentSet?.properties?.[u.property]?.variantOptions ?? []) as string[]).indexOf(u.option), u.option] as const
    const sorted = [...unsupported.values()].sort((x, y) => {
      const [a, b] = [optionOrder(x), optionOrder(y)]
      return a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)
    })
    for (const u of sorted) scope.unsupportedObservations.push({ set: d.set, property: u.property, option: u.option, variants: u.variants, reason: u.reason ?? "no canonical mapping for this option" })
    scope.sets.push({ name: d.set, variants: (d.snapshot.variants as Obj[]).length, observedVariants: observed, completeness: d.snapshot.completeness })
    const partOrder = [...d.anatomy.parts]
    const results = [...(anatomyTally.get(d.set)?.values() ?? [])].sort((x, y) => partOrder.indexOf(x.part) - partOrder.indexOf(y.part) || (x.status < y.status ? -1 : x.status > y.status ? 1 : 0))
    if (partOrder.length) scope.anatomy.push({ set: d.set, parts: partOrder, results, verification: d.verification })
  }
  // Contract order, so the scope is independent of snapshot order.
  const order = (values: Set<string>, domain: readonly unknown[] | undefined) => [...values].sort((x, y) => (domain ?? []).indexOf(x) - (domain ?? []).indexOf(y) || (x < y ? -1 : x > y ? 1 : 0))
  scope.observed = {
    props: ((component.props ?? []) as Obj[]).filter((p) => seenProps.has(p.id)).map((p) => ({ prop: p.id as string, values: order(seenProps.get(p.id)!, p.values) })),
    states: stateDefs.map((sd) => sd.id as string).filter((id) => seenStates.has(id)),
    contexts: contexts.filter((a) => seenContexts.has(a)).map((a) => ({ axis: a, values: order(seenContexts.get(a)!, (axes.get(a)?.values as Obj[] | undefined)?.map((v) => v.id)) })),
  }
  scope.assignments = observations.length
  return { observations, scope }
}

/** Observation label: state options, then canonical values (props, contexts, present slot parts, active states). */
export function describeObservation(o: Observation, scope: ObservationScope, labels: { noParts: string; noStates: string }): string {
  const a = o.assignment
  const contexts = [...scope.modes.map((m) => m.axis), ...[...a.contexts.keys()].filter((k) => !scope.modes.some((m) => m.axis === k) && !scope.fixedContexts.some((f) => f.axis === k))].map((axis) => local(a.contexts.get(axis)!))
  const slots = scope.booleans.filter((b) => b.set === o.set && a.parts.get(b.part)).map((b) => local(b.part)).join("+") || labels.noParts
  const states = [...a.states].map(local).sort().join("+") || labels.noStates
  return `${o.stateOptions.join(",")}:${[...a.props.values(), ...contexts, slots, states].join("/")}`
}

function product(lists: string[][]): string[][] {
  return lists.reduce<string[][]>((acc, values) => acc.flatMap((prefix) => values.map((v) => [...prefix, v])), [[]])
}
