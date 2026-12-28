// Normalization of a read-only Figma component-set capture (capture.ts) into the committed
// component snapshot format (`snapshotVersion` 1, evidence/figma/components/*.snapshot.json).
// Pure: the caller reads files and computes the raw digest. Variable ids become library
// variable names; node ids and set keys move into `private` objects; unknown variables are
// reported and never substituted (their ids stay private). Completeness is explicit: the
// variants must be the cartesian product of the variant options, each exactly once; anything
// else is recorded, never filled in.

type Obj = Record<string, any>

export interface NormalizeOptions {
  capturedAt: string
  rawCaptureSha256: string
  /** Variable id → "Collection/name" from the variable snapshot. */
  variableNames: ReadonlyMap<string, string>
  variableSnapshot: string
  tool?: string
}

export interface Completeness {
  variants: number
  expected: number
  cartesian: boolean
  unresolvedVariables: number
  /** Present only when not empty. */
  missing?: string[]
  duplicates?: string[]
}

/** Marker for a bound variable absent from the variable snapshot; the id is kept privately. */
export const UNRESOLVED_VARIABLE = "unresolved-variable"

export function normalizeCapture(capture: Obj, options: NormalizeOptions) {
  const unknown = new Set<string>()
  const ref = (id: string | null | undefined) => {
    if (!id) return null
    const n = options.variableNames.get(id)
    if (!n) unknown.add(id)
    return n ?? UNRESOLVED_VARIABLE
  }
  const bound = (bv: Obj) => Object.fromEntries(Object.entries(bv ?? {}).map(([k, ids]) => [k, (ids as string[]).map(ref)]))
  const paint = (p: Obj) => ({ type: p.type, visible: p.visible, color: p.color, variable: ref(p.bv) })
  const box = (n: Obj) => ({
    width: n.w,
    height: n.h,
    layout: n.layout,
    padding: [n.pl, n.pr, n.pt, n.pb],
    gap: n.gap,
    radius: n.radius,
    stroke: n.stroke,
    opacity: n.opacity,
    visible: n.visible,
    fills: (n.fills as Obj[]).map(paint),
    strokes: (n.strokes as Obj[]).map(paint),
    effects: (n.effects as Obj[]).map((e) => ({ type: e.type, visible: e.visible, spread: e.spread, radius: e.radius, offset: e.offset, color: e.color, variables: Object.fromEntries(Object.entries(e.bv as Obj).map(([k, v]) => [k, ref(v as string)])) })),
    effectStyle: n.effectStyle,
    variables: bound(n.bv),
    propertyRefs: n.refs,
  })

  const options_ = Object.fromEntries(Object.entries(capture.set.properties as Obj).filter(([, d]) => (d as Obj).type === "VARIANT").map(([k, d]) => [k, (d as Obj).variantOptions as string[]]))
  const keys = Object.keys(options_)
  const expected = keys.reduce<string[][]>((acc, k) => acc.flatMap((p) => options_[k]!.map((o) => [...p, o])), [[]]).map((p) => p.join("|"))
  const actual = (capture.variants as Obj[]).map((v) => keys.map((k) => v.props[k]).join("|"))
  const missing = expected.filter((e) => !actual.includes(e))
  const duplicates = actual.filter((a, i) => actual.indexOf(a) !== i)

  // Frame and group children are captured recursively (since 6b-3); instances stay opaque.
  const normalizeChild = (c: Obj): Obj => ({
    name: c.name,
    type: c.type,
    ...box(c),
    ...(c.text ? { text: { ...box(c.text), fontSize: c.text.fontSize, fontName: c.text.fontName, lineHeight: c.text.lineHeight, fontWeight: c.text.fontWeight, textDecoration: c.text.textDecoration, textStyle: c.text.textStyle } } : {}),
    ...(c.icon ? { icon: { ...box(c.icon), main: c.icon.main, vector: c.icon.vector ? { strokeWeight: c.icon.vector.strokeWeight, strokes: (c.icon.vector.strokes as Obj[]).map(paint), variables: bound(c.icon.vector.bv) } : null } } : {}),
    ...(c.children ? { children: (c.children as Obj[]).map(normalizeChild) } : {}),
  })
  const variants = (capture.variants as Obj[])
    .map((v) => ({
      props: Object.fromEntries(keys.map((k) => [k, v.props[k]])),
      root: box(v.root),
      children: (v.children as Obj[]).map(normalizeChild),
      private: { nodeId: v.id },
    }))
    // Deterministic order: variant option order, independent of capture order.
    .map((v) => ({ v, order: keys.map((k) => options_[k]!.indexOf(v.props[k])) }))
    .sort((a, b) => {
      for (let i = 0; i < a.order.length; i++) if (a.order[i] !== b.order[i]) return a.order[i]! - b.order[i]!
      return 0
    })
    .map((x) => x.v)

  const completeness: Completeness = {
    variants: variants.length,
    expected: expected.length,
    cartesian: missing.length === 0 && duplicates.length === 0 && actual.length === expected.length,
    unresolvedVariables: unknown.size,
    ...(missing.length ? { missing } : {}),
    ...(duplicates.length ? { duplicates } : {}),
  }
  const snapshot = {
    snapshotVersion: 1,
    capturedAt: options.capturedAt,
    source: {
      tool: options.tool ?? "figma-console-mcp",
      method: `Desktop Bridge plugin, read-only traversal of the ${capture.set.name} ${capture.set.standalone ? "standalone component (one variant, no variant properties)" : "component set"}`,
      rawCaptureSha256: options.rawCaptureSha256,
      variableSnapshot: options.variableSnapshot,
    },
    completeness,
    componentSet: {
      name: capture.set.name,
      description: capture.set.description,
      documentationLinks: capture.set.documentationLinks,
      defaultVariant: capture.set.defaultVariant,
      properties: capture.set.properties,
      private: { nodeId: capture.set.id, key: capture.set.key, ...(unknown.size ? { unresolvedVariableIds: [...unknown].sort() } : {}) },
    },
    variants,
  }
  return { snapshot, completeness }
}

/** Snapshot file name for a component set (`Button` → `button.snapshot.json`). */
export const snapshotFileName = (set: string) => `${set.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.snapshot.json`
