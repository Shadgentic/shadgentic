// Avatar parity adapters: the pinned upstream avatar.tsx (Base UI Avatar root, image and fallback,
// and a span badge; one static class list per export) and the read-only Figma Avatar and
// AvatarBadge sets. Size reaches the parts through data-size (named group/avatar), and the
// border is an ::after overlay, so each assignment is evaluated as an element tree. Image and
// fallback are evaluated as rendered elements: which one shows (image loading, failure and the
// transition between them) is runtime behavior of the primitive and is not evaluated here.
// AvatarGroup and AvatarGroupCount are composition; the avatar's ring inside a group is a
// representative code scenario (avatarInGroup), not part of the enumeration.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const AVATAR_SOURCE = "apps/website/src/components/ui/avatar.tsx"
const PROPERTIES: [string, string][] = [
  ...["width", "height", "radius", "border-width", "border-color"].map((p) => ["part.root", p] as [string, string]),
  ["part.image", "radius"],
  ...["background-color", "foreground-color", "radius", "font-size", "line-height"].map((p) => ["part.fallback", p] as [string, string]),
  ...["width", "height", "background-color", "radius", "ring-width", "ring-color"].map((p) => ["part.badge", p] as [string, string]),
  ["part.badge-icon", "icon-size"],
]

const EXPORTS = ["Avatar", "AvatarImage", "AvatarFallback", "AvatarBadge", "AvatarGroup", "AvatarGroupCount"] as const
export type AvatarCode = ComponentCode & { classes: Record<(typeof EXPORTS)[number], string[]> }

/** Each export's class list: one cn(…, className) per function (AvatarBadge joins several strings). */
export async function loadAvatarCode(repo: string): Promise<AvatarCode> {
  const source = readFileSync(join(repo, AVATAR_SOURCE), "utf8")
  const fn = (name: string) => {
    const start = source.indexOf(`function ${name}(`)
    const end = source.indexOf("\nfunction ", start + 1)
    const body = source.slice(start, end < 0 ? undefined : end)
    // AvatarBadge passes several string literals to cn; they are joined in order.
    const joined = body.replace(/cn\(\s*((?:"[^"]*",\s*)+)className\s*\)/, (_, lits: string) => `cn("${[...lits.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join(" ")}", className)`)
    return staticClasses(joined, `${AVATAR_SOURCE} ${name}`)
  }
  const classes = Object.fromEntries(EXPORTS.map((n) => [n, fn(n)])) as AvatarCode["classes"]
  const code = await componentCode(repo, Object.values(classes))
  return { ...code, classes }
}

/** The rendered tree of an assignment: image, fallback, then the badge (with its icon). */
export function avatarTree(code: AvatarCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  const children: ElementSpec[] = []
  if (present("part.image")) children.push({ part: "part.image", tag: "img", classes: code.classes.AvatarImage, attrs: { "data-slot": "avatar-image" } })
  if (present("part.fallback")) children.push({ part: "part.fallback", tag: "span", classes: code.classes.AvatarFallback, attrs: { "data-slot": "avatar-fallback" } })
  if (present("part.badge")) {
    const icon: ElementSpec[] = present("part.badge-icon") ? [{ part: "part.badge-icon", tag: "svg", classes: [] }] : []
    children.push({ part: "part.badge", tag: "span", classes: code.classes.AvatarBadge, attrs: { "data-slot": "avatar-badge" }, children: icon })
  }
  return { part: "part.root", tag: "span", classes: code.classes.Avatar, attrs: { "data-slot": "avatar", "data-size": a.props.get("prop.size")! }, borderFrom: "after", children }
}

/** Representative composition scenario: one avatar of `size` inside an AvatarGroup. */
export function avatarInGroup(code: AvatarCode, size: string, state: CodeState) {
  const avatar: ElementSpec = { part: "part.root", tag: "span", classes: code.classes.Avatar, attrs: { "data-slot": "avatar", "data-size": size }, borderFrom: "after" }
  const count: ElementSpec = { part: "part.group-count", tag: "div", classes: code.classes.AvatarGroupCount, attrs: { "data-slot": "avatar-group-count" } }
  return code.elements({ part: "part.group", tag: "div", classes: code.classes.AvatarGroup, attrs: { "data-slot": "avatar-group" }, children: [avatar, count] }, state)
}

/** Present parts only; the badge icon exists only in a badge. */
const applies = (a: CanonicalAssignment, part: string) =>
  part === "part.root" || (a.variables.get(`part:${part}`) !== false && (part !== "part.badge-icon" || a.variables.get("part:part.badge") !== false))

export function avatarCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: AvatarCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(
    input,
    code,
    { properties: PROPERTIES, labels: { noParts: "empty", noStates: "rest" }, classes: () => [], tree: (a) => avatarTree(code, a), applies, expectedFlags: ["dark"] },
    {
      scope: "Static code parity (Tailwind compilation of the pinned upstream avatar.tsx), evaluated per element tree over every combination of optional parts. Image and fallback are evaluated as rendered elements; which one shows is runtime. Not browser-rendered conformance and not accessibility conformance.",
      assumptions: [
        "Canonical configuration; 16 px root font size.",
        "Browser supports color-mix(): the @supports branches apply.",
        "Base UI renders the root and fallback as span elements and the image as img; the badge icon is a direct svg child of the badge.",
      ],
      deferred: [{ context: "image loading status", note: "Image loading, failure, the fallback delay and the image-to-fallback transition are runtime behavior of the Base UI primitive (Step 7)." }],
      notes: [
        "The border is the ::after overlay's (inset, rounded, mix-blend-darken; lighten in dark mode); blend modes are not canonical properties.",
        "Badge position (absolute inline-end bottom), z-index, bg-blend-color and the primary-foreground text color of badge content are not compared.",
        "AvatarGroup (overlap through -space-x-2, a ring on each child avatar) and AvatarGroupCount are composition outside the enumeration; the group ring is checked in a representative code scenario.",
      ],
      expectedScope: { fixedContexts: [], assumedPresent: [] },
    },
    options,
  )
}

const SET_PARTS: Record<string, readonly string[]> = {
  Avatar: ["part.root", "part.image", "part.fallback"],
  AvatarBadge: ["part.badge", "part.badge-icon"],
}

export const avatarFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "empty", noStates: "rest" },
  // Figma draws the border on the "after (border)" overlay layer and the badge ring as a stroke.
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, borderLayer: { "part.root": "after (border)" }, ringFromStroke: ["part.badge"] }),
  applicability: (o, part) => (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part) ? "skip" : "compare"),
}

export const avatarFigmaReport = (input: ComponentInputs) => figmaParityReport(input, avatarFigmaAdapter)
