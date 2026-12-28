// One-off, reviewed authoring migration for Step 4b: the canonical Button contract, its React
// binding and the two context axes it needs. Idempotent; never runs in CI.
//   node scripts/migrations/step-4b.ts
//
// Token reference rule (ADR S4-19): a binding references the existing Style (component) token
// when that token expresses the upstream behavior; otherwise it references the canonical token
// the upstream implementation uses. No new tokens or aliases are created.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("../..", import.meta.url))
const read = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const write = (p: string, d: unknown) => {
  mkdirSync(join(root, p, ".."), { recursive: true })
  writeFileSync(join(root, p), JSON.stringify(d, null, 2) + "\n")
}
const SHADCN = { project: "shadcn-ui/ui", revision: "055aa6b7837b1808456a24beb4c97a677864aa82", path: "apps/v4/registry/bases/base/ui/button.tsx", license: "MIT" }

// 1. Context axes for direction and ButtonGroup membership.
const configPath = "contracts/configurations/shadgentic.json"
const configuration = read(configPath)
const contextAxes = [
  {
    id: "sg.config.axis.direction",
    title: "Direction",
    kind: "context",
    values: [
      { id: "sg.config.direction.ltr", title: "Left to right", verification: "unverified" },
      { id: "sg.config.direction.rtl", title: "Right to left", verification: "unverified" },
    ],
  },
  {
    id: "sg.config.axis.button-group",
    title: "Button group membership",
    kind: "context",
    values: [
      { id: "sg.config.button-group.standalone", title: "Standalone", verification: "unverified" },
      { id: "sg.config.button-group.grouped", title: "Inside a button group", verification: "unverified" },
    ],
  },
]
configuration.axes = [...(configuration.axes as Obj[]).filter((a) => !contextAxes.some((c) => c.id === a.id)), ...contextAxes]
write(configPath, configuration)

// 2. Canonical Button contract.
const VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"]
const SIZES = ["default", "xs", "sm", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"]
const variant = (...v: string[]) => ({ prop: "prop.variant", in: v })
const size = (...v: string[]) => ({ prop: "prop.size", in: v })
const state = (s: string) => ({ state: `state.${s}` })
const dark = { context: "sg.config.axis.color-mode", in: ["sg.config.color-mode.dark"] }
const light = { context: "sg.config.axis.color-mode", in: ["sg.config.color-mode.light"] }
const present = (part: string) => ({ part, present: true })
const all = (...c: Obj[]) => (c.length === 1 ? c[0]! : { all: c })
const T = "sg.token."
const bindings: Obj[] = []
const bind = (id: string, property: string, priority: number, when: Obj | undefined, ref: string, part = "part.root") =>
  bindings.push({ id: `binding.${id}`, part, property, priority, ...(when ? { when } : {}), ...(ref.startsWith(T) ? { token: ref } : { keyword: ref }) })
const style = (name: string) => `${T}component.button.${name}`

// Base (priority 0): every Button.
bind("radius", "radius", 0, undefined, style("radius"))
bind("border-width", "border-width", 0, undefined, style("border-width"))
bind("border-color", "border-color", 0, undefined, "transparent")
bind("font-size", "font-size", 0, undefined, style("text.sm"))
bind("line-height", "line-height", 0, undefined, style("leading.sm"))
bind("font-weight", "font-weight", 0, undefined, `${T}base.font-weight.medium`)
for (const part of ["part.icon-start", "part.icon-end"]) bind(`${part.slice(5)}-size`, "icon-size", 0, present(part), style("icon-size.default"), part)

// Variants (priority 10; color-mode-specific overrides 11).
const v = (name: string, bg: string, fg: string | undefined) => {
  bind(`${name}-bg`, "background-color", 10, variant(name), bg)
  if (fg) bind(`${name}-fg`, "foreground-color", 10, variant(name), fg)
}
v("default", style("default.bg"), style("default.fg"))
v("outline", style("outline.bg"), style("outline.fg"))
bind("outline-border", "border-color", 10, variant("outline"), style("outline.border"))
bind("outline-bg-dark", "background-color", 11, all(variant("outline"), dark), `${T}semantic.alpha.input.30`)
v("secondary", style("secondary.bg"), style("secondary.fg"))
v("ghost", style("ghost.bg"), style("ghost.fg"))
v("destructive", style("destructive.bg"), style("destructive.fg"))
v("link", style("link.bg"), style("link.fg"))
bind("link-underline-offset", "text-underline-offset", 10, variant("link"), `${T}base.spacing.1`)

// Sizes (priority 20; icon slot padding 21).
const sizeToken: Record<string, string> = { default: "default", xs: "xs", sm: "sm", lg: "lg", icon: "default", "icon-xs": "xs", "icon-sm": "sm", "icon-lg": "lg" }
for (const s of SIZES) {
  bind(`height-${s}`, "height", 20, size(s), style(`height.${sizeToken[s]}`))
  if (s.startsWith("icon")) bind(`width-${s}`, "width", 20, size(s), style(`height.${sizeToken[s]}`))
}
for (const s of ["default", "xs", "sm", "lg"]) {
  bind(`padding-start-${s}`, "padding-inline-start", 20, size(s), style(`padding-x.${s}`))
  bind(`padding-end-${s}`, "padding-inline-end", 20, size(s), style(`padding-x.${s}`))
  bind(`padding-start-icon-${s}`, "padding-inline-start", 21, all(size(s), present("part.icon-start")), style(`padding-x-icon.${s}`))
  bind(`padding-end-icon-${s}`, "padding-inline-end", 21, all(size(s), present("part.icon-end")), style(`padding-x-icon.${s}`))
  bind(`gap-${s}`, "gap", 20, size(s), style(`gap.${s === "lg" ? "default" : s}`))
}
bind("radius-xs", "radius", 20, size("xs", "icon-xs"), style("radius.xs"))
bind("radius-sm", "radius", 20, size("sm", "icon-sm"), style("radius.sm"))
bind("font-size-xs", "font-size", 20, size("xs"), style("text.xs"))
bind("font-size-sm", "font-size", 20, size("sm"), style("font-size.sm"))
bind("line-height-xs", "line-height", 20, size("xs"), style("leading.xs"))
for (const part of ["part.icon-start", "part.icon-end"]) {
  bind(`${part.slice(5)}-size-xs`, "icon-size", 20, all(size("xs", "icon-xs"), present(part)), style("icon-size.xs"), part)
  bind(`${part.slice(5)}-size-sm`, "icon-size", 20, all(size("sm"), present(part)), style("icon-size.sm"), part)
}

// Hover (30; dark 31).
bind("default-bg-hover", "background-color", 30, all(variant("default"), state("hover")), style("default.bg-hover"))
bind("outline-bg-hover", "background-color", 30, all(variant("outline"), state("hover")), style("outline.bg-hover"))
// Upstream: dark hover overrides expanded (higher specificity), so it ranks above expanded (40).
bind("outline-bg-hover-dark", "background-color", 41, all(variant("outline"), state("hover"), dark), `${T}semantic.alpha.input.50`)
bind("outline-fg-hover", "foreground-color", 30, all(variant("outline"), state("hover")), style("outline.fg-hover"))
bind("secondary-bg-hover", "background-color", 30, all(variant("secondary"), state("hover")), style("secondary.bg-hover"))
bind("ghost-bg-hover", "background-color", 30, all(variant("ghost"), state("hover")), style("ghost.bg-hover"))
bind("ghost-bg-hover-dark", "background-color", 41, all(variant("ghost"), state("hover"), dark), `${T}semantic.alpha.muted.50`)
bind("ghost-fg-hover", "foreground-color", 30, all(variant("ghost"), state("hover")), style("ghost.fg-hover"))
bind("destructive-bg-hover", "background-color", 30, all(variant("destructive"), state("hover")), style("destructive.bg-hover"))
bind("link-underline-hover", "text-decoration", 30, all(variant("link"), state("hover")), "underline")

// Expanded (40): the popup this button controls is open.
// Upstream: in dark mode the outline background (input/30) is not replaced by expanded.
bind("outline-bg-expanded", "background-color", 40, all(variant("outline"), state("expanded"), light), `${T}semantic.muted`)
bind("outline-fg-expanded", "foreground-color", 40, all(variant("outline"), state("expanded")), `${T}semantic.foreground`)
bind("secondary-bg-expanded", "background-color", 40, all(variant("secondary"), state("expanded")), style("secondary.bg"))
bind("secondary-fg-expanded", "foreground-color", 40, all(variant("secondary"), state("expanded")), style("secondary.fg"))
bind("ghost-bg-expanded", "background-color", 40, all(variant("ghost"), state("expanded")), `${T}semantic.muted`)
bind("ghost-fg-expanded", "foreground-color", 40, all(variant("ghost"), state("expanded")), `${T}semantic.foreground`)

// Focus visible (50; destructive 51).
bind("focus-border", "border-color", 50, state("focus-visible"), style("focus.border"))
bind("focus-ring-width", "ring-width", 50, state("focus-visible"), style("ring-width"))
bind("focus-ring-color", "ring-color", 50, state("focus-visible"), style("focus.ring"))
bind("destructive-focus-border", "border-color", 51, all(variant("destructive"), state("focus-visible")), style("destructive.focus-border"))
bind("destructive-focus-ring", "ring-color", 51, all(variant("destructive"), state("focus-visible")), style("destructive.focus-ring"))

// Upstream: in dark mode the outline border (input) wins over the focus border, not over invalid.
bind("outline-border-dark", "border-color", 55, all(variant("outline"), dark), `${T}semantic.input`)

// Invalid (60; color-mode-specific ring 61).
bind("invalid-border", "border-color", 60, state("invalid"), style("invalid.border"))
bind("invalid-ring-width", "ring-width", 60, state("invalid"), style("ring-width"))
bind("invalid-ring-color-light", "ring-color", 61, all(state("invalid"), light), `${T}semantic.alpha.destructive.20`)
bind("invalid-ring-color-dark", "ring-color", 61, all(state("invalid"), dark), `${T}semantic.alpha.destructive.40`)

// Disabled (70) and pressed (80).
bind("disabled-opacity", "opacity", 70, state("disabled"), `${T}base.opacity.50`)
bind("disabled-pointer-events", "pointer-events", 70, state("disabled"), "none")
bind("pressed-offset", "translate-y", 80, all(state("pressed"), { not: state("popup-trigger") }), `${T}base.spacing.px`)

const button = {
  $schema: "https://shadgentic.com/schemas/contracts/0.1/component.schema.json",
  schemaVersion: "0.1.0",
  kind: "component",
  id: "sg.component.button",
  version: "0.1.0",
  status: "draft",
  title: "Button",
  description: "Triggers an action. Canonical behavior follows the pinned shadcn/ui base-nova Button (Base UI primitive).",
  license: { spdx: "LicenseRef-Shadgentic" },
  provenance: { class: "upstream-derived", sources: [SHADCN], notes: "API, behavior and accessibility preserved from upstream (apiPolicy preserve-upstream)." },
  upstream: { registry: "shadcn", item: "button", docs: "https://ui.shadcn.com/docs/components/button" },
  apiPolicy: "preserve-upstream",
  props: [
    { id: "prop.variant", title: "Variant", origin: "upstream", type: "enum", values: VARIANTS, default: "default" },
    { id: "prop.size", title: "Size", origin: "upstream", type: "enum", values: SIZES, default: "default" },
    { id: "prop.disabled", title: "Disabled", origin: "upstream", type: "boolean", default: false, description: "Disables the button: activation is prevented and it is presented as unavailable." },
    {
      id: "prop.focusable-when-disabled",
      title: "Focusable when disabled",
      origin: "upstream",
      type: "boolean",
      default: false,
      description: "Behavior: a disabled button stays in the focus order and is announced as disabled, while activation stays prevented.",
    },
    { id: "prop.children", title: "Content", origin: "upstream", type: "content", description: "Label content; may include icons in the inline-start and inline-end slots." },
  ],
  parts: [
    { id: "part.root", role: "element", ariaRole: "button", cardinality: "1", description: "The button. A native button by default; another element keeps the button role and keyboard activation." },
    { id: "part.icon-start", role: "slot", cardinality: "0..1", description: "Icon before the label in reading order (data-icon=inline-start)." },
    { id: "part.label", role: "content", cardinality: "0..1", description: "Text label." },
    { id: "part.icon-end", role: "slot", cardinality: "0..1", description: "Icon after the label in reading order (data-icon=inline-end)." },
  ],
  states: [
    { id: "state.hover", kind: "interaction" },
    { id: "state.focus-visible", kind: "interaction" },
    { id: "state.pressed", kind: "interaction", description: "Being activated by pointer or keyboard." },
    { id: "state.disabled", kind: "derived", derivedFrom: { prop: "prop.disabled", in: [true] } },
    { id: "state.invalid", kind: "semantic", description: "aria-invalid is set." },
    { id: "state.expanded", kind: "semantic", description: "The popup this button controls is open (aria-expanded)." },
    { id: "state.popup-trigger", kind: "semantic", description: "The button opens a popup (aria-haspopup); the pressed offset is not applied." },
  ],
  exclusions: [
    {
      states: ["state.disabled", "state.hover"],
      evidence: { source: "upstream-style", reference: "button.tsx at 055aa6b: disabled:pointer-events-none", verification: "verified" },
    },
    {
      states: ["state.disabled", "state.pressed"],
      evidence: { source: "upstream-behavior", reference: "pointer-events none and Base UI activation prevention; keyboard :active on a focusable disabled button not verified", verification: "unverified" },
    },
  ],
  contexts: ["sg.config.axis.color-mode", "sg.config.axis.direction", "sg.config.axis.button-group"],
  tokenBindings: bindings,
  required: ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "font-size", "line-height", "font-weight"].map((property) => ({ part: "part.root", property })),
  rules: [
    {
      id: "rule.accessible-name",
      require: { accessibleName: true },
      description: "Every button has an accessible name. The mechanism is not prescribed: visible content, visually hidden text, aria-label or aria-labelledby.",
    },
  ],
  accessibility: [
    { id: "a11y.role", requirement: "The root exposes the button role: a native button by default; when rendered as another element (Base UI render with nativeButton false) the primitive provides the role and keyboard activation.", source: "upstream", wcag: ["4.1.2"], verification: "automated-and-manual" },
    { id: "a11y.accessible-name", requirement: "Every button has an accessible name; icon-only sizes have no visible text, so the name comes from another mechanism.", source: "shadgentic", wcag: ["4.1.2", "2.5.3"], verification: "automated-and-manual" },
    { id: "a11y.keyboard", requirement: "Enter and Space activate the button.", source: "upstream", wcag: ["2.1.1"], verification: "automated" },
    { id: "a11y.focus-visible", requirement: "Keyboard focus is visibly indicated (focus ring and border).", source: "upstream", wcag: ["2.4.7"], verification: "manual" },
    { id: "a11y.disabled-semantics", requirement: "Disabled: exposed as disabled; activation is prevented; by default removed from the focus order (native disabled).", source: "upstream", wcag: ["4.1.2"], verification: "automated-and-manual" },
    { id: "a11y.disabled-focusable", requirement: "With focusable-when-disabled: exposed as disabled (aria-disabled), stays focusable, activation is prevented by the primitive.", source: "upstream", wcag: ["4.1.2", "2.1.1"], verification: "automated-and-manual" },
    { id: "a11y.states", requirement: "Invalid and expanded are exposed with aria-invalid and aria-expanded; their visual treatment does not rely on color alone to convey information.", source: "shadgentic", wcag: ["4.1.2", "1.4.1"], verification: "manual" },
    { id: "a11y.target-size", requirement: "Targets are at least 24 by 24 CSS pixels unless a WCAG 2.5.8 exception applies (spacing, equivalent, inline, user agent control, essential). Static token values do not establish conformance.", source: "shadgentic", wcag: ["2.5.8"], verification: "manual" },
    { id: "a11y.contrast", requirement: "Label text and non-text indicators meet contrast requirements, measured on rendered output.", source: "shadgentic", wcag: ["1.4.3", "1.4.11"], verification: "automated-and-manual" },
  ],
}
write("contracts/components/button.json", button)

// 3. React binding (code binding component entry).
const codePath = "bindings/code/website.json"
const code = read(codePath)
const exact = { cardinality: "one-to-one", direction: "bidirectional", reversibility: "reversible", fidelity: "exact", verification: { status: "pending" } }
const bool = [{ canonical: [true], platform: [true] }, { canonical: [false], platform: [false] }]
const entry = {
  use: { contract: "sg.component.button", range: "~0.1.0" },
  module: "@/components/ui/button",
  exports: [
    { name: "Button", role: "component" },
    { name: "buttonVariants", role: "styling-api", covers: ["prop.variant", "prop.size"] },
  ],
  nativeProps: { typeRef: "ButtonPrimitive.Props" },
  props: [
    { name: "variant", target: { prop: "prop.variant" }, transform: { name: "passthrough" }, ...exact },
    { name: "size", target: { prop: "prop.size" }, transform: { name: "passthrough" }, ...exact },
    { name: "disabled", target: { prop: "prop.disabled" }, transform: { name: "value-map" }, ...exact, values: bool },
    { name: "focusableWhenDisabled", target: { prop: "prop.focusable-when-disabled" }, transform: { name: "value-map" }, ...exact, values: bool },
    { name: "children", target: { prop: "prop.children" }, transform: { name: "passthrough" }, ...exact },
  ],
  states: [
    { target: { state: "state.hover" }, transform: { name: "selector", params: { pseudo: "hover" } }, ...exact },
    { target: { state: "state.focus-visible" }, transform: { name: "selector", params: { pseudo: "focus-visible" } }, ...exact },
    { target: { state: "state.pressed" }, transform: { name: "selector", params: { pseudo: "active" } }, ...exact },
    { target: { state: "state.invalid" }, transform: { name: "selector", params: { aria: { name: "aria-invalid", value: "true" } } }, ...exact },
    { target: { state: "state.expanded" }, transform: { name: "selector", params: { aria: { name: "aria-expanded", value: "true" } } }, ...exact },
    { target: { state: "state.popup-trigger" }, transform: { name: "selector", params: { aria: { name: "aria-haspopup" } } }, ...exact },
  ],
  parts: [
    { target: { part: "part.root" }, transform: { name: "selector", params: { data: { name: "data-slot", value: "button" } } }, ...exact },
    { target: { part: "part.icon-start" }, transform: { name: "selector", params: { data: { name: "data-icon", value: "inline-start" } } }, ...exact },
    { target: { part: "part.icon-end" }, transform: { name: "selector", params: { data: { name: "data-icon", value: "inline-end" } } }, ...exact },
  ],
  contexts: [
    {
      target: { context: "sg.config.axis.direction" },
      transform: { name: "selector", params: { attribute: { name: "dir" } } },
      ...exact,
      values: [
        { canonical: ["sg.config.direction.ltr"], platform: ["ltr"] },
        { canonical: ["sg.config.direction.rtl"], platform: ["rtl"] },
      ],
    },
  ],
  notRepresented: [
    { ref: "sg.config.axis.color-mode", reason: "not-applicable", note: "Realized by token modes (.dark on an ancestor)." },
    { ref: "sg.config.axis.button-group", reason: "not-applicable", note: "Deferred to ButtonGroup: upstream applies in-data-[slot=button-group]:rounded-lg. The contextual dependency is kept in the contract." },
  ],
}
code.components = [...((code.components ?? []) as Obj[]).filter((c) => c.use.contract !== "sg.component.button"), entry]
write(codePath, code)
process.stdout.write(`Button: ${bindings.length} token bindings\n`)
