// Read-only Figma component-set capture (ADR S6-14); a standalone component (not inside a set) is
// captured as a one-variant set with no variant properties (Step 6d-2). The source below runs in the Figma plugin
// context (Desktop Bridge, figma_execute) and only reads: it never creates, edits or removes
// nodes, styles, variables or properties. Its output is normalized by `normalizeCapture`
// (normalize.ts); identifiers stay in fields the normalizer moves into `private` objects.
// test/figma-capture.test.ts checks the source statically (no member assignment, no write API)
// and runs it against a read-only object graph that throws on any write.

/** Plugin source that captures one component set (or, when no set has the name, one standalone component) by exact name; `variants` optionally restricts to matching variant properties. */
export function captureSource(set: string, variants?: Record<string, string[]>): string {
  return `
const SET = ${JSON.stringify(set)};
const ONLY = ${JSON.stringify(variants ?? null)};
await figma.loadAllPagesAsync();
const sets = figma.root.findAllWithCriteria({ types: ["COMPONENT_SET"] }).filter((s) => s.name === SET);
const singles = sets.length ? [] : figma.root.findAllWithCriteria({ types: ["COMPONENT"] }).filter((c) => c.name === SET && !(c.parent && c.parent.type === "COMPONENT_SET"));
if (sets.length + singles.length !== 1) return { error: "expected exactly one component set or standalone component named " + SET + ", found " + (sets.length + singles.length) };
const standalone = singles.length === 1;
const set = standalone ? singles[0] : sets[0];
const ids = (v) => (v == null ? null : Array.isArray(v) ? v.map((x) => (x && x.id) || null) : [v.id || null]);
const paint = (p) => ({ type: p.type, visible: p.visible, color: p.type === "SOLID" ? [p.color.r, p.color.g, p.color.b, p.opacity] : undefined, bv: (p.boundVariables && p.boundVariables.color && p.boundVariables.color.id) || null });
const effect = (e) => ({ type: e.type, visible: e.visible, spread: e.spread, radius: e.radius, offset: e.offset, color: e.color ? [e.color.r, e.color.g, e.color.b, e.color.a] : undefined, bv: Object.fromEntries(Object.entries(e.boundVariables || {}).map(([k, v]) => [k, v.id])) });
const styleName = async (id) => (typeof id === "string" && id ? ((await figma.getStyleByIdAsync(id)) || {}).name || null : null);
const node = async (n) => ({
  w: n.width, h: n.height, layout: n.layoutMode,
  pl: n.paddingLeft, pr: n.paddingRight, pt: n.paddingTop, pb: n.paddingBottom, gap: n.itemSpacing,
  radius: [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius],
  stroke: [n.strokeTopWeight, n.strokeRightWeight, n.strokeBottomWeight, n.strokeLeftWeight],
  opacity: n.opacity, visible: n.visible,
  fills: Array.isArray(n.fills) ? n.fills.map(paint) : [],
  strokes: Array.isArray(n.strokes) ? n.strokes.map(paint) : [],
  effects: Array.isArray(n.effects) ? n.effects.map(effect) : [],
  effectStyle: await styleName(n.effectStyleId),
  bv: Object.fromEntries(Object.entries(n.boundVariables || {}).map(([k, v]) => [k, ids(v)])),
  refs: n.componentPropertyReferences || {},
});
const iconOf = async (i) => {
  const main = await i.getMainComponentAsync();
  const vec = i.findOne ? i.findOne((n) => n.type === "VECTOR") : null;
  return { ...(await node(i)), main: main ? main.name : null, vector: vec ? { strokeWeight: vec.strokeWeight, strokes: vec.strokes.map(paint), bv: Object.fromEntries(Object.entries(vec.boundVariables || {}).map(([k, v]) => [k, ids(v)])) } : null };
};
const textOf = async (t) => ({ ...(await node(t)), fontSize: t.fontSize, fontName: t.fontName, lineHeight: t.lineHeight, fontWeight: t.fontWeight, textDecoration: t.textDecoration, textStyle: await styleName(t.textStyleId) });
const child = async (c) => {
  const t = c.type === "TEXT" ? c : c.findOne ? c.findOne((n) => n.type === "TEXT") : null;
  const i = c.findOne ? c.findOne((n) => n.type === "INSTANCE") : null;
  const nested = (c.type === "FRAME" || c.type === "GROUP") && c.children && c.children.length ? { children: await Promise.all(c.children.map(child)) } : {};
  return { name: c.name, type: c.type, ...(await node(c)), ...(t ? { text: await textOf(t) } : {}), ...(i ? { icon: await iconOf(i) } : {}), ...nested };
};
const keep = (v) => !ONLY || Object.entries(ONLY).every(([k, opts]) => opts.includes(v.variantProperties[k]));
const variants = [];
for (const v of standalone ? [set] : set.children.filter((c) => c.type === "COMPONENT" && keep(c))) variants.push({ id: v.id, props: standalone ? {} : v.variantProperties, root: await node(v), children: await Promise.all(v.children.map(child)) });
return { result: { set: { id: set.id, key: set.key, name: set.name, description: set.description, documentationLinks: set.documentationLinks, defaultVariant: standalone ? null : set.defaultVariant ? set.defaultVariant.name : null, properties: set.componentPropertyDefinitions, ...(standalone ? { standalone: true } : {}) }, variants } };
`
}
