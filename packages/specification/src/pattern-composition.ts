// Composition evidence for pattern contracts (Step 6g-0). A pattern has no component of its own:
// its Figma representation is a set of instances of bound component sets. From a committed
// composition snapshot (evidence/figma/patterns), this checks that every instance the composition
// places is a set bound to a contract the pattern uses, and, given the pattern's Figma anatomy,
// that each region's layer is present where declared and is a set bound to a contract the region
// accepts. Visual properties stay the composed components' own parity evidence.
//
// Two rules (Step 6g-1, maintainer decisions): an instance of a set drawing the pattern itself is
// part of the same composition (Queue draws its sections with QueueSection), so it is looked into,
// not checked against `uses`; and a content-sample set stands for consumer content (Markdown, the
// docs helper, DSC-007), so it is neither a component nor counted as placed. A third (Step 6g-2):
// an unbound house part takes its identity from the inventory (compositionIdentities). A fourth
// (Step 6g-3a): a frame the pattern draws itself depicts the composed component whose tokens it
// paints with (drawnIdentity), and any other drawing is a problem. A fifth (Step 6g-3b, ADR S6-101):
// a pattern-owned part's layer shows only tokens its token bindings name (partObservations).

type Obj = Record<string, any>

export interface CompositionNode {
  name: string
  type?: string
  set?: string
  variant?: string
  /** Paint variables of a node drawn outside an instance (snapshots from Step 6g-3a). */
  paints?: string[]
  /** Variables each field is bound to, as Collection::name (snapshots from Step 6g-3b). */
  vars?: Record<string, string | string[]>
  /** The Figma infrastructure role of an instance's main component, such as icon-infrastructure (snapshots from Step 6h-2). */
  infrastructure?: string
  children?: CompositionNode[]
}

/** Sets that stand for consumer content, with the decision that classifies them. */
export const CONTENT_SAMPLE_SETS: ReadonlyMap<string, string> = new Map([["Markdown", "DSC-007: the docs helper components/markdown, site infrastructure"]])

/**
 * Instances the composition itself places: those at the variant root and those in slots. A bound
 * component's other descendants are its own structure, covered by its own evidence. `ownSets` are
 * the sets drawing the pattern itself, looked into as part of the composition.
 */
export function placedInstances(children: readonly CompositionNode[], at: string[] = [], ownSets: ReadonlySet<string> = new Set(), depicted: ReadonlySet<CompositionNode> = new Set()): { set: string; path: string[] }[] {
  return children.flatMap((n) => {
    const path = [...at, n.name]
    // A depicting part's layer draws the depicted component: its content is that component's structure.
    if (depicted.has(n)) return []
    if (n.set === undefined || ownSets.has(n.set)) return placedInstances(n.children ?? [], path, ownSets, depicted)
    if (CONTENT_SAMPLE_SETS.has(n.set)) return []
    // An icon from the icon-infrastructure pages (Lucide) is content, as the Icon set is (Step 6h-2, decision E2).
    if (n.infrastructure === "icon-infrastructure") return []
    return [{ set: n.set, path }, ...slotContents(n.children ?? [], path, ownSets, depicted)]
  })
}

// Slots may sit inside the component's own nested instances (TraceCollapsibleContent > inner > children).
function slotContents(children: readonly CompositionNode[], at: string[], ownSets: ReadonlySet<string>, depicted: ReadonlySet<CompositionNode>): { set: string; path: string[] }[] {
  return children.flatMap((n) => {
    const path = [...at, n.name]
    return n.type === "SLOT" ? placedInstances(n.children ?? [], path, ownSets, depicted) : slotContents(n.children ?? [], path, ownSets, depicted)
  })
}

/**
 * Set identities for composition evidence: the bound sets' contracts and, for a house part the
 * inventory classifies but no binding maps (InputGroupButton, DSC-069), the component whose page
 * draws it as its root or a part (Step 6g-2, maintainer decision). A bound set takes precedence; a
 * set name classified on two pages stays unresolved.
 */
export function compositionIdentities(bound: ReadonlyMap<string, string>, inventoryEntries: readonly Obj[]): Map<string, string> {
  const classified = new Map<string, string | null>()
  for (const e of inventoryEntries) {
    if (e.kind !== "component") continue
    // Standalone components too (ItemActions, DSC-040): instances of them name the component itself.
    for (const s of [...(e.figma?.sets ?? []), ...(e.figma?.standalone ?? [])] as Obj[]) if (s.role === "root" || s.role === "part") classified.set(s.name, classified.has(s.name) ? null : e.id)
  }
  const ids = new Map(bound)
  for (const [set, id] of classified) if (id && !ids.has(set)) ids.set(set, id)
  return ids
}

/** The library binding's Figma variables and their tokens, keyed Collection::name. */
export function libraryVariables(figmaBinding: Obj): Map<string, string> {
  return new Map(((figmaBinding.variables ?? []) as Obj[]).map((v) => [`${v.collection}::${v.name}`, v.token as string]))
}

/**
 * Component token namespaces and their contracts, from the inventory (marker: sg.component.marker).
 * A namespace several components share (menu, toggle) identifies none of them.
 */
export function tokenOwners(inventoryEntries: readonly Obj[]): Map<string, string> {
  const owners = new Map<string, string | null>()
  for (const e of inventoryEntries) if (e.kind === "component" && e.tokens?.namespace) owners.set(e.tokens.namespace, owners.has(e.tokens.namespace) ? null : e.id)
  return new Map([...owners].filter((x): x is [string, string] => x[1] !== null))
}

/**
 * The composed component a frame the pattern draws itself depicts: the owner of its paints' token
 * namespace, when every paint uses that one namespace (Checkpoint's rules, marker/line: Marker's
 * separator rule; Step 6g-3a, maintainer decision D1). Unbound or mixed paints depict nothing.
 */
export function drawnIdentity(paints: readonly string[] | undefined, owners: ReadonlyMap<string, string>): string | undefined {
  // Since Step 6g-3b, paints carry their collection (Style::button/outline/bg); the namespace follows it (Step 6h-2, decision E1).
  const name = (p: string) => (p.includes("::") ? p.slice(p.indexOf("::") + 2) : p)
  const namespaces = new Set((paints ?? []).map(name).map((p) => (p.includes("/") && !p.startsWith("unbound:") ? p.slice(0, p.indexOf("/")) : "")))
  const [ns] = namespaces
  return namespaces.size === 1 && ns ? owners.get(ns) : undefined
}

// Frames and shapes with paints the composition draws itself: outside instances, the pattern's own sets looked into.
function drawnNodes(children: readonly CompositionNode[], at: string[], ownSets: ReadonlySet<string>, depicted: ReadonlySet<CompositionNode> = new Set(), parent?: CompositionNode): { node: CompositionNode; path: string[]; parent?: CompositionNode }[] {
  return children.flatMap((n) => {
    const path = [...at, n.name]
    if ((n.set !== undefined && !ownSets.has(n.set)) || depicted.has(n)) return []
    return [...(n.paints?.length ? [{ node: n, path, parent }] : []), ...drawnNodes(n.children ?? [], path, ownSets, depicted, n)]
  })
}

/**
 * The style property each bound Figma field gives a pattern-owned part (ADR S6-101). Fills are the
 * text color on text and the background elsewhere; physical paddings follow the reading direction.
 * Font family is not bound (decision P5: no font-family in the style vocabulary).
 */
const FIELD_PROPERTY: Record<string, string> = {
  strokes: "border-color",
  fontSize: "font-size",
  fontWeight: "font-weight",
  lineHeight: "line-height",
  itemSpacing: "gap",
  paddingTop: "padding-block",
  paddingBottom: "padding-block",
  topLeftRadius: "radius",
  topRightRadius: "radius",
  bottomLeftRadius: "radius",
  bottomRightRadius: "radius",
  height: "height",
  width: "width",
  minHeight: "min-height",
  strokeWeight: "border-width",
  strokeTopWeight: "border-width",
  strokeBottomWeight: "border-width",
  strokeLeftWeight: "border-width",
  strokeRightWeight: "border-width",
}
const UNBOUND_FIELDS = new Set(["fontFamily"])

function fieldProperty(field: string, node: CompositionNode, rtl: boolean): string | undefined {
  if (field === "fills") return node.type === "TEXT" ? "foreground-color" : "background-color"
  if (field === "paddingLeft") return rtl ? "padding-inline-end" : "padding-inline-start"
  if (field === "paddingRight") return rtl ? "padding-inline-start" : "padding-inline-end"
  return FIELD_PROPERTY[field]
}

/**
 * The tokens a pattern-owned part's layer shows, resolved through the library binding's variables
 * (Collection::name to token id), and the problems against the part's token bindings: every bound
 * field must resolve to a token the part binds for that property.
 */
export function partObservations(part: Obj, node: CompositionNode, bindings: readonly Obj[], variables: ReadonlyMap<string, string>, rtl = false): { observed: string[]; problems: string[] } {
  const bound = new Set(bindings.filter((b) => b.part === part.id && b.token).map((b) => `${b.property} ${b.token}`))
  const observed: string[] = []
  const problems: string[] = []
  for (const [field, value] of Object.entries(node.vars ?? {})) {
    if (UNBOUND_FIELDS.has(field)) continue
    const property = fieldProperty(field, node, rtl)
    for (const name of Array.isArray(value) ? value : [value]) {
      const token = variables.get(name)
      if (!property) problems.push(`${part.id}: ${field} is bound to ${name}, a field no style property represents.`)
      else if (!token) problems.push(`${part.id}: ${field} uses ${name}, which the library binds to no token.`)
      else if (!bound.has(`${property} ${token}`)) problems.push(`${part.id}: ${property} shows ${token}, which the part does not bind.`)
      else observed.push(`${part.id} ${property} ${token}`)
    }
  }
  return { observed, problems }
}

function resolve(children: readonly CompositionNode[], path: readonly string[]): CompositionNode[] {
  const [head, ...rest] = path
  const found = children.filter((n) => n.name === head)
  return rest.length === 0 ? found : found.flatMap((n) => resolve(n.children ?? [], rest))
}

/**
 * Problems of one composition snapshot against its pattern contract. `setContracts` maps each
 * bound Figma component set to its contract; `anatomy` is the pattern's Figma binding anatomy;
 * `owners` maps component token namespaces to their contracts (tokenOwners); `variables` maps the
 * library's Figma variables to tokens. A frame the pattern draws itself must depict a component it
 * uses (drawnIdentity) or be a pattern-owned part whose bound fields its token bindings account for
 * (ADR S6-101); a part with `depicts` is checked structurally, and its content is the depicted
 * component's own. An empty anatomy path is the variant root; a repeated region or part (0..n,
 * 1..n) may resolve to several layers. `observed` collects the part tokens each variant shows.
 */
export function compositionProblems(pattern: Obj, snapshot: Obj, setContracts: ReadonlyMap<string, string>, anatomy?: readonly Obj[], ownSets: ReadonlySet<string> = new Set(), owners: ReadonlyMap<string, string> = new Map(), variables: ReadonlyMap<string, string> = new Map(), observed: Set<string> = new Set()): string[] {
  const uses = new Set((pattern.uses as Obj[]).map((u) => u.contract as string))
  const regions = new Map((pattern.regions as Obj[]).map((r) => [r.id as string, new Set(r.accepts as string[])]))
  const parts = new Map(((pattern.parts ?? []) as Obj[]).map((p) => [p.id as string, p]))
  const repeated = new Set([...(pattern.regions as Obj[]), ...parts.values()].filter((x) => x.cardinality === "0..n" || x.cardinality === "1..n").map((x) => x.id as string))
  const problems: string[] = []
  for (const v of snapshot.variants as Obj[]) {
    const variant = Object.entries(v.props as Obj).map(([k, x]) => `${k}=${x}`).join(", ")
    const rtl = v.props?.dir === "rtl"
    const root: CompositionNode = { name: "", paints: v.root?.paints, vars: v.root?.vars, children: v.children ?? [] }
    const mapped = (anatomy ?? []).map((a) => ({ a, layers: (a.representations as Obj[]).map((r) => ({ r, found: r.path.length === 0 ? [root] : resolve(v.children ?? [], r.path) })) }))
    const depicted = new Set(mapped.filter((m) => parts.get(m.a.part)?.depicts).flatMap((m) => m.layers.flatMap((l) => l.found)))
    const partOf = new Map(mapped.filter((m) => parts.has(m.a.part) && !parts.get(m.a.part)!.depicts).flatMap((m) => m.layers.flatMap((l) => l.found.map((n) => [n, parts.get(m.a.part)!] as const))))
    for (const { set, path } of placedInstances(v.children ?? [], [], ownSets, depicted)) {
      const contract = setContracts.get(set)
      if (!contract) problems.push(`${variant}: ${path.join(" > ")} is an instance of "${set}", which no binding maps to a contract.`)
      else if (!uses.has(contract)) problems.push(`${variant}: ${path.join(" > ")} draws ${contract}, which the pattern does not use.`)
    }
    for (const { node, path, parent } of drawnNodes([root], [], ownSets, depicted)) {
      if (partOf.has(node)) continue
      // A scrolling part's edge fade: a shape the part draws as its overflow affordance (decision P4).
      if (node.type === "RECTANGLE" && parent && partOf.get(parent)?.overflow === "scroll-inline") continue
      const contract = drawnIdentity(node.paints, owners)
      const at = path.slice(1).join(" > ") || "the variant root"
      if (!contract) problems.push(`${variant}: ${at} draws ${node.paints!.join(", ")} itself, which no composed component's tokens account for.`)
      else if (!uses.has(contract)) problems.push(`${variant}: ${at} depicts ${contract}, which the pattern does not use.`)
    }
    for (const { a, layers } of mapped) {
      const accepts = regions.get(a.part)
      const part = parts.get(a.part)
      if (!accepts && !part) {
        problems.push(`${variant}: anatomy names "${a.part}", which is neither a region nor a part of ${pattern.id}.`)
        continue
      }
      for (const { r, found } of layers) {
        const at = r.path.join(" > ") || "the variant root"
        if ((found.length > 1 && !repeated.has(a.part)) || (r.cardinality === "1" && found.length === 0)) problems.push(`${variant}: ${a.part} expects ${r.cardinality} layer at ${at}; found ${found.length}.`)
        for (const n of found) {
          if (accepts) {
            const contract = n.set === undefined ? drawnIdentity(n.paints, owners) : setContracts.get(n.set)
            if (!contract || !accepts.has(contract)) problems.push(`${variant}: ${a.part} at ${at} draws ${contract ?? "no bound component"}, which the region does not accept.`)
          } else if (n.set !== undefined && !ownSets.has(n.set)) {
            problems.push(`${variant}: ${a.part} at ${at} is an instance of "${n.set}"; a pattern-owned part is drawn by the pattern.`)
          } else if (part!.depicts) {
            if (n.paints?.length) problems.push(`${variant}: ${a.part} at ${at} depicts ${part!.depicts} and draws ${n.paints.join(", ")} itself.`)
          } else {
            const o = partObservations(part!, n, (pattern.tokenBindings ?? []) as Obj[], variables, rtl)
            for (const x of o.problems) problems.push(`${variant}: ${x}`)
            for (const x of o.observed) observed.add(x)
          }
        }
      }
    }
  }
  return problems
}
