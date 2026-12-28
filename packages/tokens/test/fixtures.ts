// Synthetic model for resolver tests. Not Shadgentic specification data.

import type { ConfigurationDoc, TokenSetDoc } from "../src/model.ts"

const header = { schemaVersion: "0.1.0", version: "0.1.0", status: "draft", license: { spdx: "MIT" }, provenance: { class: "original" } } as const
const axis = (name: string, kind: string, values: string[], withDefault = true) => ({
  id: `sg.config.axis.${name}`,
  title: name,
  kind,
  values: values.map((v) => ({ id: `sg.config.${name}.${v}`, title: v, verification: "verified" })),
  ...(withDefault && (kind === "token-mode" || kind === "implementation") ? { default: `sg.config.${name}.${values[0]}` } : {}),
})

export const configuration = {
  ...header,
  kind: "configuration",
  id: "sg.config.fixture",
  axes: [axis("style", "token-mode", ["a", "b"]), axis("color-mode", "color-mode", ["light", "dark"]), axis("direction", "context", ["ltr", "rtl"])],
  configurations: [
    { id: "sg.config.base", title: "Base", select: {} },
    { id: "sg.config.b", title: "B", extends: "sg.config.base", select: { "sg.config.axis.style": "sg.config.style.b" } },
    { id: "sg.config.loop-a", title: "Loop A", extends: "sg.config.loop-b", select: {} },
    { id: "sg.config.loop-b", title: "Loop B", extends: "sg.config.loop-a", select: {} },
  ],
} as unknown as ConfigurationDoc

const srgb = (r: number, g: number, b: number) => ({ literal: { color: { space: "srgb", components: [r, g, b], alpha: 1 } } })
const byMode = (light: unknown, dark: unknown) => [
  { select: { "sg.config.axis.color-mode": "sg.config.color-mode.light" }, value: light },
  { select: { "sg.config.axis.color-mode": "sg.config.color-mode.dark" }, value: dark },
]

export const tokens = {
  ...header,
  kind: "token-set",
  id: "sg.tokenset.fixture",
  tokens: [
    { id: "sg.token.base.black", type: "color", tier: "primitive", value: srgb(0, 0, 0) },
    { id: "sg.token.base.white", type: "color", tier: "primitive", value: srgb(1, 1, 1) },
    { id: "sg.token.color.primary", type: "color", tier: "semantic", axes: ["sg.config.axis.color-mode"], values: byMode({ alias: "sg.token.base.black" }, { alias: "sg.token.base.white" }) },
    { id: "sg.token.color.primary.alpha.80", type: "color", tier: "semantic", value: { derive: { op: "alpha", args: [{ ref: "sg.token.color.primary" }, { number: 0.8 }] } } },
    { id: "sg.token.color.mix", type: "color", tier: "semantic", value: { derive: { op: "color-mix", space: "oklab", args: [{ ref: "sg.token.base.white" }, { ref: "sg.token.base.black" }, { number: 0.5 }] } } },
    { id: "sg.token.radius.base", type: "dimension", tier: "primitive", value: { literal: { dimension: { value: 0.625, unit: "rem" } } } },
    { id: "sg.token.radius.md", type: "dimension", tier: "semantic", value: { derive: { op: "multiply", args: [{ ref: "sg.token.radius.base" }, { number: 0.8 }] } } },
    { id: "sg.token.radius.sm", type: "dimension", tier: "semantic", value: { derive: { op: "min", args: [{ ref: "sg.token.radius.md" }, { dimension: { value: 12, unit: "px" } }] } } },
    { id: "sg.token.gap.em", type: "dimension", tier: "semantic", value: { derive: { op: "add", args: [{ dimension: { value: 4, unit: "px" } }, { dimension: { value: 1, unit: "em" } }] } } },
    { id: "sg.token.scale", type: "number", tier: "semantic", value: { derive: { op: "max", args: [{ number: 1 }, { number: 2 }] } } },
    { id: "sg.token.huge", type: "number", tier: "semantic", value: { derive: { op: "multiply", args: [{ number: 1e308 }, { number: 10 }] } } },
    { id: "sg.token.bad-fraction", type: "color", tier: "semantic", value: { derive: { op: "alpha", args: [{ ref: "sg.token.base.black" }, { number: 1.5 }] } } },
    { id: "sg.token.wrong-type", type: "dimension", tier: "semantic", value: { alias: "sg.token.base.black" } },
    { id: "sg.token.dangling", type: "color", tier: "semantic", value: { alias: "sg.token.missing" } },
    { id: "sg.token.on-dangling", type: "color", tier: "semantic", value: { derive: { op: "alpha", args: [{ ref: "sg.token.dangling" }, { number: 0.5 }] } } },
    // A cycle that exists only when style a is selected.
    { id: "sg.token.cycle.x", type: "color", tier: "component", axes: ["sg.config.axis.style"], values: [
      { select: { "sg.config.axis.style": "sg.config.style.a" }, value: { alias: "sg.token.cycle.y" } },
      { select: { "sg.config.axis.style": "sg.config.style.b" }, value: srgb(0.2, 0.2, 0.2) },
    ] },
    { id: "sg.token.cycle.y", type: "color", tier: "component", value: { alias: "sg.token.cycle.x" } },
    { id: "sg.token.style-only-a", type: "color", tier: "component", axes: ["sg.config.axis.style"], values: [
      { select: { "sg.config.axis.style": "sg.config.style.a" }, value: srgb(0.1, 0.1, 0.1) },
    ] },
  ],
} as unknown as TokenSetDoc
