// Step 0 discrepancies applicable to Button (D1, D2, D3, D7, D8, D10, D13), established from
// the read-only snapshots, and proposed Figma corrections. Proposals are never applied.

import { clampToSrgb, convert, type Color } from "@shadgentic/tokens"
import type { FigmaIssue } from "./figma-button.ts"
import type { Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, any>

const hex = (c: Color) => {
  const s = convert({ ...clampToSrgb(c).color }, "srgb")
  return `#${s.components.map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}${s.alpha < 1 ? Math.round(s.alpha * 255).toString(16).padStart(2, "0") : ""}`.toUpperCase()
}

export function buttonFindings(component: Obj, variables: Snapshot, contract: Obj, issues: FigmaIssue[], resolveCanonical: (token: string, mode: "light" | "dark") => Color | undefined) {
  const set = component.componentSet
  const variants = component.variants as Obj[]
  const defaultSize = contract.props.find((p: Obj) => p.id === "prop.size").default
  const figmaDefault = Object.fromEntries((set.defaultVariant as string).split(", ").map((kv: string) => kv.split("=")))
  const linkHover = variants.filter((v) => v.props.variant === "link" && v.props.state === "hover" && !String(v.props.size).startsWith("icon"))
  const underlined = linkHover.filter((v) => v.children.find((c: Obj) => c.name === "label")?.text?.textDecoration === "UNDERLINE")
  const fillOf = (v: Obj) => JSON.stringify((v.root.fills as Obj[]).filter((p) => p.visible).map((p) => p.variable ?? p.color))
  const pairs = variants.filter((v) => v.props.state === "active").map((v) => [v, variants.find((h) => h.props.state === "hover" && ["variant", "size", "dir"].every((k) => h.props[k] === v.props[k]))!])
  const activeReusesHover = pairs.filter(([a, h]) => fillOf(a) === fillOf(h)).length
  const styleButtonVars = variables.variables.filter((v) => v.collection === "Style" && v.name.startsWith("button/"))
  const withWebSyntax = styleButtonVars.filter((v) => v.codeSyntax?.WEB).length
  const fontVariable = variants[0].children.find((c: Obj) => c.name === "label")?.text?.variables?.fontFamily?.[0]
  const nonLowercase = Object.keys(set.properties).map((k) => k.split("#")[0]!).filter((k) => k !== k.toLowerCase())
  const findings = [
    { id: "D1", status: figmaDefault.size === defaultSize ? "resolved" : "unresolved", observed: `Figma default variant size=${figmaDefault.size}`, canonical: `size=${defaultSize}` },
    { id: "D2", status: underlined.length === linkHover.length ? "resolved-in-figma" : "unresolved", observed: `${underlined.length}/${linkHover.length} labelled link hover variants are underlined`, canonical: "hover:underline" },
    { id: "D3", status: "simulation (proposed deviation dev.button-active-simulation)", observed: `${activeReusesHover}/${pairs.length} active variants reuse the hover fill; no pressed offset`, canonical: "pressed: 1 px offset (translate-y), fill unchanged" },
    { id: "D7", status: withWebSyntax === styleButtonVars.length ? "resolved" : "unresolved (deferred to Step 5)", observed: `${withWebSyntax}/${styleButtonVars.length} Style/button variables have WEB code syntax` },
    { id: "D8", status: "unresolved (no Figma change)", observed: `label font family bound to ${fontVariable}; Figma Font default mode is Inter`, canonical: "canonical configuration selects Geist" },
    { id: "D10", status: nonLowercase.length ? "unresolved (Step 8)" : "resolved", observed: `component properties not in lowercase: ${nonLowercase.join(", ") || "none"}` },
    { id: "D13", status: set.description || set.documentationLinks?.length ? "partially resolved" : "unresolved", observed: `description ${set.description ? "present" : "empty"}; ${set.documentationLinks?.length ?? 0} documentation links` },
  ]

  const proposals: Obj[] = []
  const propose = (id: string, target: string, change: string, rationale: string, evidence: Obj = {}) => proposals.push({ id, target, change, rationale, status: "proposed", applied: false, ...evidence })
  if (findings[0]!.status === "unresolved") propose("FC-D1", "Button component set", `Make size=${defaultSize} the default variant (move it first in the set).`, "The canonical and upstream default size is default.")
  if (findings[1]!.status === "unresolved") propose("FC-D2", "Button link hover variants", "Underline the label text.", "Upstream applies hover:underline.")
  propose("FC-D3", "Button active variants", "Keep the hover-fill simulation as an approved deviation, or show the 1 px offset.", "Pressed has no fill change upstream; only the offset.")
  if (findings[6]!.status === "unresolved") propose("FC-D13", "Button component set", "Add a description and a documentation link.", "Documentation metadata is missing.")
  propose("FC-expanded", "Button component set", "Represent the expanded state (aria-expanded) for outline, secondary and ghost.", "Canonical state without a Figma representation (proposed deviation dev.button-expanded-unsupported).")
  // Token-level corrections from the mismatches.
  const seen = new Set<string>()
  for (const i of issues.filter((x) => x.value === "mismatch")) {
    const key = `${i.property}|${i.contract}|${i.figma}`
    if (seen.has(key)) continue
    seen.add(key)
    const mode = i.examples[0]!.split(":")[1]!.split("/")[2] as "light" | "dark"
    const canonical = i.contract?.startsWith("sg.token.") ? resolveCanonical(i.contract, mode) : undefined
    propose(
      `FC-${proposals.length + 1}`,
      i.figma === "literal" ? `Button ${[...new Set(i.examples.map((e) => e.split("/")[1]))].join(", ")} variants: unbound ${i.property}` : `${i.figma} (${i.property}, ${mode})`,
      canonical ? `Resolve to the canonical ${i.contract} in ${mode} mode (${hex(canonical)} after srgb-clip).` : `Align with ${i.contract}.`,
      "Figma value differs from the canonical specification beyond tolerance.",
      { assignments: i.assignments, examples: i.examples },
    )
  }
  propose("FC-radius", "Mode/radius", "Alias Radius/radius/lg instead of the literal 10, so the radius option drives the base radius.", "Upstream --radius is the configurable base; Figma's Mode/radius does not follow Radius modes (B6 dependency).")
  return { findings, proposals }
}
