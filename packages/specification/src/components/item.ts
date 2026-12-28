// Item parity adapters: the pinned upstream item.tsx (itemVariants on the Base UI useRender root,
// itemMediaVariants on ItemMedia, one static class list per other export) and the read-only Figma
// Item, ItemMedia, ItemContent, ItemTitle and ItemDescription sets. useRender turns the state
// { slot, variant, size } into data attributes, which the parts read through group/item. Every
// part is optional; the title and description sit in the content when there is one. ItemGroup
// and ItemSeparator are composition (ItemSeparator is the Separator contract), checked in
// representative code scenarios. Interactive rendering (render prop) is deferred.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import type { CodeState } from "../code/cascade.ts"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const ITEM_SOURCE = "apps/website/src/components/ui/item.tsx"
const PROPERTIES: [string, string][] = [
  ...["background-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "gap"].map((p) => ["part.root", p] as [string, string]),
  ...["gap", "width", "height", "radius"].map((p) => ["part.media", p] as [string, string]),
  ["part.icon", "icon-size"],
  ["part.content", "gap"],
  ...["font-size", "line-height", "font-weight"].map((p) => ["part.title", p] as [string, string]),
  ...["foreground-color", "font-size", "line-height"].map((p) => ["part.description", p] as [string, string]),
  ["part.actions", "gap"],
  ["part.header", "gap"],
  ["part.footer", "gap"],
]

const EXPORTS = ["ItemContent", "ItemTitle", "ItemDescription", "ItemActions", "ItemHeader", "ItemFooter", "ItemGroup"] as const
export type ItemCode = ComponentCode & { classes: Record<(typeof EXPORTS)[number], string[]>; root: (variant: string, size: string) => string[]; media: (variant: string) => string[] }

export async function loadItemCode(repo: string): Promise<ItemCode> {
  const source = readFileSync(join(repo, ITEM_SOURCE), "utf8")
  const configs = extractCvaConfigs(ITEM_SOURCE, source) ?? []
  const item = configs.find((c) => c.name === "itemVariants")
  const media = configs.find((c) => c.name === "itemMediaVariants")
  if (!item || !media) throw new Error("itemVariants and itemMediaVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  const buildItem = cva(item.base, { variants: item.variants, defaultVariants: item.defaultVariants })
  const buildMedia = cva(media.base, { variants: media.variants, defaultVariants: media.defaultVariants })
  const split = (s: string) => s.split(/\s+/).filter(Boolean)
  // Item renders className: cn(itemVariants({ variant, size, className })); ItemMedia likewise.
  const roots = new Map(Object.keys(item.variants.variant!).flatMap((v) => Object.keys(item.variants.size!).map((s) => [`${v}|${s}`, split(cn(buildItem({ variant: v, size: s })))] as const)))
  const medias = new Map(Object.keys(media.variants.variant!).map((v) => [v, split(cn(buildMedia({ variant: v })))]))
  const fn = (name: string) => {
    const start = source.indexOf(`function ${name}(`)
    const end = source.indexOf("\nfunction ", start + 1)
    return staticClasses(source.slice(start, end < 0 ? undefined : end), `${ITEM_SOURCE} ${name}`)
  }
  const classes = Object.fromEntries(EXPORTS.map((n) => [n, fn(n)])) as ItemCode["classes"]
  const code = await componentCode(repo, [...roots.values(), ...medias.values(), ...Object.values(classes)])
  return { ...code, classes, root: (v, s) => roots.get(`${v}|${s}`)!, media: (v) => medias.get(v)! }
}

const itemElement = (code: ItemCode, variant: string, size: string, children: ElementSpec[]): ElementSpec => ({ part: "part.root", tag: "div", classes: code.root(variant, size), attrs: { "data-slot": "item", "data-variant": variant, "data-size": size }, children })

export function itemTree(code: ItemCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  const el = (part: string, name: (typeof EXPORTS)[number], slot: string, tag = "div", children?: ElementSpec[]): ElementSpec => ({ part, tag, classes: code.classes[name], attrs: { "data-slot": slot }, ...(children ? { children } : {}) })
  const mediaVariant = a.props.get("prop.media-variant")!
  const text: ElementSpec[] = []
  if (present("part.title")) text.push(el("part.title", "ItemTitle", "item-title"))
  if (present("part.description")) text.push(el("part.description", "ItemDescription", "item-description", "p"))
  const children: ElementSpec[] = []
  if (present("part.header")) children.push(el("part.header", "ItemHeader", "item-header"))
  if (present("part.media")) children.push({ part: "part.media", tag: "div", classes: code.media(mediaVariant), attrs: { "data-slot": "item-media", "data-variant": mediaVariant }, children: present("part.icon") ? [{ part: "part.icon", tag: "svg", classes: [] }] : [] })
  if (present("part.content")) children.push(el("part.content", "ItemContent", "item-content", "div", text))
  else children.push(...text)
  if (present("part.actions")) children.push(el("part.actions", "ItemActions", "item-actions"))
  if (present("part.footer")) children.push(el("part.footer", "ItemFooter", "item-footer"))
  return itemElement(code, a.props.get("prop.variant")!, a.props.get("prop.size")!, children)
}

/** Representative composition: ItemGroup's gap for groups of items of one size. */
export function itemGroupGap(code: ItemCode, size: string, state: CodeState = { dark: false, dir: "ltr" } as CodeState) {
  const tree: ElementSpec = { part: "part.group", tag: "div", classes: code.classes.ItemGroup, attrs: { "data-slot": "item-group", role: "list" }, children: [itemElement(code, "default", size, []), itemElement(code, "default", size, [])] }
  const v = code.elements(tree, state).get("part.group|gap")?.value
  return v?.kind === "length" ? v.px : undefined
}

/** Present parts only; the icon exists only in media; only image media has a fixed size and radius. */
const applies = (a: CanonicalAssignment, part: string, property: string) =>
  part === "part.root" ||
  (a.variables.get(`part:${part}`) !== false &&
    (part !== "part.icon" || a.variables.get("part:part.media") !== false) &&
    (part !== "part.media" || property === "gap" || a.props.get("prop.media-variant") === "image"))

export function itemCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ItemCode, options: { memoize?: boolean } = {}) {
  const group = ["default", "sm", "xs"].map((size) => ({ size, gap: itemGroupGap(code, size) ?? null }))
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "row", noStates: "rest" }, classes: () => [], tree: (a) => itemTree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream item.tsx), evaluated per element tree over every combination of optional parts, variants, sizes and media variants. The default div rendering only. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "useRender renders data-slot, data-variant and data-size from its state; the title and description are children of the content when it is present and of the item otherwise."],
    deferred: [
      { context: "render (interactive rendering)", note: "The focus-visible ring and the [a]: hover fill apply when the consumer renders a link or button; interaction is verified with that rendering (Step 7)." },
      { context: "dropdown-menu-content", note: "The xs size drops its padding inside dropdown menu content (in-data-[slot=dropdown-menu-content]:p-0); DropdownMenu is not onboarded, so the selector is reported unsupported." },
    ],
    notes: [
      "The title's color is inherited (not compared). The title (leading-snug) and description (leading-normal) line heights are unitless and have no canonical token: reported, not bound.",
      "Layout (flex wrap, basis-full, alignment, line clamping, the media's translate and self-start) and transitions are not canonical properties.",
      "ItemSeparator is the Separator contract (horizontal, my-2 margin); its requirements are Separator's and are not repeated.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: { composition: "ItemGroup gap by item size (has-data-[size=…])", coverage: "representative", values: group },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = {
  Item: ["part.root"],
  ItemMedia: ["part.media", "part.icon"],
  ItemContent: ["part.content", "part.title", "part.description"],
  ItemTitle: ["part.title"],
  ItemDescription: ["part.description"],
}

export const itemFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "row", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, width: (x) => x.assignment.props.get("prop.media-variant") === "image", height: (x) => x.assignment.props.get("prop.media-variant") === "image" }),
  applicability: (o, part, property) => (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part, property) ? "skip" : "compare"),
}

export const itemFigmaReport = (input: ComponentInputs) => figmaParityReport(input, itemFigmaAdapter)
