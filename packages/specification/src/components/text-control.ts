// Shared adapter pieces of the native text controls (Input, Textarea): the element tree with its
// ::placeholder and ::file-selector-button pseudo-elements, the md viewport assumption, and the
// Figma reading of the value text. Each control keeps its own contract, bindings and properties.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { staticClasses } from "./shared.ts"

/** Upstream sets text-base below md and text-sm from md; reports evaluate at md and up, as Figma draws. */
export const MD = "media (width >= 48rem)"

export interface TextControlCode extends ComponentCode {
  classes: string[]
  /** The same sources without the md media query: the viewport below 48rem. */
  belowMd: ComponentCode
}

export async function loadTextControlCode(repo: string, source: string): Promise<TextControlCode> {
  const classes = staticClasses(readFileSync(join(repo, source), "utf8"), source)
  const [code, belowMd] = await Promise.all([componentCode(repo, [classes], undefined, { media: [MD] }), componentCode(repo, [classes])])
  return { ...code, classes, belowMd }
}

export function textControlTree(code: TextControlCode, tag: "input" | "textarea", a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  return {
    part: "part.root",
    tag,
    classes: code.classes,
    attrs: { "data-slot": tag },
    pseudo: { ...(present("part.placeholder") ? { placeholder: "part.placeholder" } : {}), ...(present("part.file-button") ? { file: "part.file-button" } : {}) },
  }
}

/** Present pseudo-element parts only. */
export const textControlApplies = (a: CanonicalAssignment, part: string) => part === "part.root" || a.variables.get(`part:${part}`) !== false

/**
 * Figma draws the value or placeholder as a text layer (the root's typography) and the file
 * button as text only: its box (height, fill, border) is not drawn, so only its text is compared.
 */
export const textControlFigmaAdapter = (properties: [string, string][], unsupported: Record<string, string> = {}): FigmaParityAdapter => ({
  properties,
  unsupported,
  labels: { noParts: "empty", noStates: "rest" },
  observe: (o, part, property) =>
    figmaValue(o, part, property, { framePadding: true, rootText: (x) => (x.variant.children as Record<string, any>[]).find((c) => c.type === "TEXT" && c !== x.layers.get("part.file-button")) }),
  applicability: (o, part, property) => {
    if (!textControlApplies(o.assignment, part)) return "skip"
    if (part === "part.file-button") return !o.layers.has(part) ? "skip" : ["font-size", "font-weight", "foreground-color"].includes(property) ? "compare" : "not-applicable"
    return "compare"
  },
})
