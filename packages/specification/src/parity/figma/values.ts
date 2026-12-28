// How Figma represents canonical properties in an observed variant, shared by the component
// adapters. Layers come from the binding's anatomy (o.layers): the root frame, the part.label
// layer (its text style) and slot icons. Components choose only which layout rules apply.

import { round6 } from "@shadgentic/tokens"
import type { FigmaValue } from "./compare.ts"
import type { Observation } from "./observations.ts"

type Obj = Record<string, any>

export interface FigmaReadOptions {
  /** The label layer's own horizontal padding is part of the visible inline padding and gap (Button, Badge). */
  labelInset?: boolean
  /** Whether the root width is a canonical value in this observation (otherwise it is a sample size). */
  width?: (o: Observation) => boolean
  /** Whether the root height is a canonical value in this observation. */
  height?: (o: Observation) => boolean
  /** The layer whose icon stroke carries the foreground color when there is no text (Button icon-only). */
  contentIcon?: string
  /** Inline padding is the frame's own, whether or not a label part exists (multi-part components). */
  framePadding?: boolean
  /**
   * The icon part each part's code end padding holds, positioned absolutely over it (Native Select's
   * chevron over pr-8), that Figma lays out in flow: the end padding is frame padding + gap + icon width.
   */
  inFlowEndIcon?: Readonly<Record<string, string>>
  /** Parts whose ring Figma draws as the frame's stroke (Card): ring width and color read from it. */
  ringFromStroke?: readonly string[]
  /** The text layer whose style is the root's typography when the root has no label part (form controls). */
  rootText?: (o: Observation) => Obj | undefined
  /**
   * The child layer whose stroke draws a part's border (Avatar's overlay, the Figma counterpart of
   * a ::after border in code), by part.
   */
  borderLayer?: Readonly<Record<string, string>>
}

const v1 = (vars: Obj | undefined, key: string) => (vars?.[key] as string[] | undefined)?.filter(Boolean) ?? []
const solid = (paints: Obj[] | undefined) => (paints ?? []).find((p) => p.visible && p.type === "SOLID")
const color = (p: Obj | undefined): FigmaValue | undefined => (p ? { variables: p.variable ? [p.variable] : [], literal: p.color, kind: "color" } : undefined)

export function figmaValue(o: Observation, part: string, property: string, options: FigmaReadOptions = {}): FigmaValue | undefined {
  const { variant, assignment: a, layers } = o
  const ltr = a.contexts.get("sg.config.axis.direction") !== "sg.config.direction.rtl"
  const iconStart = a.parts.get("part.icon-start") === true
  const iconEnd = a.parts.get("part.icon-end") === true
  if (part !== "part.root" && property === "icon-size") {
    const icon = layers.get(part)
    return icon ? { variables: v1(icon.variables, "width"), literal: icon.width, kind: "dimension" } : undefined
  }
  // The part's own layer: the variant root for part.root, otherwise its resolved anatomy layer
  // (read as a box with its own text). part.root's text is the label part's.
  const root = part === "part.root" ? variant.root : layers.get(part)
  if (!root) return undefined
  const label = part === "part.root" ? layers.get("part.label") : undefined
  const text = part === "part.root" ? (label?.text ?? options.rootText?.(o)?.text) : (root.text ?? ((root.children ?? []) as Obj[]).find((c) => c.text)?.text)
  switch (property) {
    case "background-color":
      return color(solid(root.fills)) ?? { variables: [], literal: [0, 0, 0, 0], kind: "color" }
    case "foreground-color": {
      const content = options.contentIcon ? layers.get(options.contentIcon) : undefined
      return color(solid(text ? text.fills : content?.icon?.vector?.strokes))
    }
    case "border-color":
    case "border-width": {
      const name = options.borderLayer?.[part]
      const layer = name ? ((root.children ?? variant.children ?? []) as Obj[]).find((c) => c.name === name) : root
      if (!layer) return undefined
      return property === "border-color" ? color(solid(layer.strokes)) : { variables: v1(layer.variables, "strokeTopWeight"), literal: layer.stroke[0], kind: "dimension" }
    }
    case "border-block-end-width":
      // A bottom stroke (horizontal writing mode: block-end is the bottom); a weight without a
      // visible stroke paint draws nothing.
      return solid(root.strokes) ? { variables: v1(root.variables, "strokeBottomWeight"), literal: root.stroke[2], kind: "dimension" } : undefined
    case "border-block-start-width":
      return { variables: v1(root.variables, "strokeTopWeight"), literal: root.stroke[0], kind: "dimension" }
    case "radius":
      return { variables: v1(root.variables, "topLeftRadius"), literal: root.radius[0], kind: "dimension" }
    case "height":
      return !options.height || options.height(o) ? { variables: v1(root.variables, "height"), literal: root.height, kind: "dimension" } : undefined
    case "width":
      return options.width?.(o) ? { variables: v1(root.variables, "width"), literal: root.width, kind: "dimension" } : undefined
    case "padding-inline-start":
    case "padding-inline-end": {
      if (!options.framePadding && !label?.visible) return undefined
      const start = property === "padding-inline-start"
      // Figma mirrors RTL variants, so the logical start is the left edge only in LTR.
      const side = start === ltr ? 0 : 1
      const key = side === 0 ? "paddingLeft" : "paddingRight"
      const frame = { variables: v1(root.variables, key), literal: root.padding[side] as number }
      const flowIcon = start ? undefined : options.inFlowEndIcon?.[part]
      const icon = flowIcon ? layers.get(flowIcon) : undefined
      if (icon) {
        // Code's end padding holds the absolutely positioned icon; Figma lays the icon out in flow
        // after the gap, so the visible end inset is the frame's padding, the gap and the icon.
        const pieces = [frame.variables, v1(root.variables, "itemSpacing"), v1(icon.variables, "width")]
        const literal = [frame.literal, root.gap as number, icon.width as number]
        return { variables: pieces.every((v) => v.length === 1) ? pieces.flat() : [], literal, kind: "dimension", composite: true }
      }
      if (!options.labelInset || !label || (start ? iconStart : iconEnd)) return { ...frame, kind: "dimension" }
      const inset = { variables: v1(label.variables, key), literal: label.padding[side] as number }
      return { variables: [...frame.variables, ...inset.variables], literal: [frame.literal, inset.literal], kind: "dimension", composite: true }
    }
    case "padding-block":
    case "padding-block-start":
      return root.padding?.[2] == null ? undefined : { variables: v1(root.variables, "paddingTop"), literal: root.padding[2], kind: "dimension" }
    case "padding-block-end":
      return root.padding?.[3] == null ? undefined : { variables: v1(root.variables, "paddingBottom"), literal: root.padding[3], kind: "dimension" }
    case "gap": {
      if (!options.labelInset) return root.layout === "NONE" ? undefined : { variables: v1(root.variables, "itemSpacing"), literal: root.gap, kind: "dimension" }
      if (!label?.visible || (!iconStart && !iconEnd)) return undefined
      const side = iconStart === ltr ? 0 : 1
      const key = side === 0 ? "paddingLeft" : "paddingRight"
      return { variables: [...v1(root.variables, "itemSpacing"), ...v1(label.variables, key)], literal: [root.gap, label.padding[side]], kind: "dimension", composite: true }
    }
    case "font-size":
      return text ? { variables: v1(text.variables, "fontSize"), literal: text.fontSize, kind: "dimension" } : undefined
    case "line-height":
      if (text?.lineHeight?.unit === "PIXELS") return { variables: v1(text.variables, "lineHeight"), literal: text.lineHeight.value, kind: "dimension", fontSize: text.fontSize }
      // A percentage of the font size is a resolved pixel value with no variable of its own.
      if (text?.lineHeight?.unit === "PERCENT") return { variables: v1(text.variables, "lineHeight"), literal: round6((text.fontSize * text.lineHeight.value) / 100), kind: "dimension", ratio: round6(text.lineHeight.value / 100) }
      return undefined
    case "font-weight":
      return text ? { variables: v1(text.variables, "fontWeight"), literal: text.fontWeight, kind: "number" } : undefined
    case "opacity":
      return root.opacity === 1 ? undefined : { variables: v1(root.variables, "opacity"), literal: round6(root.opacity * 100), kind: "number" }
    case "ring-width":
    case "ring-color": {
      if (options.ringFromStroke?.includes(part)) {
        const stroke = solid(root.strokes)
        if (!stroke) return undefined
        return property === "ring-width" ? { variables: v1(root.variables, "strokeTopWeight"), literal: root.stroke[0], kind: "dimension" } : color(stroke)
      }
      const ring = (root.effects as Obj[]).find((e) => e.visible && e.type === "DROP_SHADOW" && e.spread > 0 && e.radius === 0)
      if (!ring) return undefined
      return property === "ring-width"
        ? { variables: ring.variables.spread ? [ring.variables.spread] : [], literal: ring.spread, kind: "dimension" }
        : { variables: ring.variables.color ? [ring.variables.color] : [], literal: ring.color, kind: "color" }
    }
    case "text-decoration":
      return text?.textDecoration === "UNDERLINE" ? { variables: [], literal: "underline", kind: "keyword" } : undefined
    default:
      return undefined
  }
}
