// Carousel parity adapters: the pinned upstream carousel.tsx (embla-carousel-react 8.5.2) and the
// read-only Figma Carousel sets. The composed tree is the root region, the viewport and slide
// container, two slides and the previous and next buttons. The buttons are the Button component
// (buttonVariants of their variant and size) with Carousel's position and rounded-full: Button owns
// their appearance, Carousel only their radius. Whether a button is disabled is Embla's scroll state
// (canScrollPrev, canScrollNext); scrolling, snapping, dragging and looping are Embla's runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const CAROUSEL_SOURCE = "apps/website/src/components/ui/carousel.tsx"
/** Upstream sources the Carousel evidence reads besides carousel.tsx (its cache key). */
export const CAROUSEL_SOURCES = [BUTTON_SOURCE]
/** Installed packages whose rendering the tree describes (the evidence key records their versions). */
export const CAROUSEL_PACKAGES = ["embla-carousel-react"]

const PROPERTIES: [string, string][] = [
  ["part.item", "padding-inline-start"], ["part.item", "padding-block-start"],
  ["part.previous", "radius"], ["part.next", "radius"],
]
/** Button properties compared between a navigation button and a standalone Button. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight", "opacity"]

type Orientation = "horizontal" | "vertical"
export type CarouselCode = ComponentCode & {
  root: string[]
  viewport: string[]
  content: (o: Orientation) => string[]
  item: (o: Orientation) => string[]
  nav: (side: "previous" | "next", o: Orientation, variant: string, size: string) => string[]
  button: (variant: string, size: string) => string[]
  variants: string[]
  sizes: string[]
}

export async function loadCarouselCode(repo: string): Promise<CarouselCode> {
  const text = readFileSync(join(repo, CAROUSEL_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const split = (s: string) => s.split(/\s+/).filter(Boolean)
  const need = (m: RegExpExecArray | null, what: string) => {
    if (!m) throw new Error(`${CAROUSEL_SOURCE}: no ${what}.`)
    return m
  }
  const root = split(need(/className=\{cn\("([^"]+)", className\)\}\s*role="region"/.exec(text), "root class")[1]!)
  const viewport = split(need(/className="([^"]+)"\s*data-slot="carousel-content"/.exec(text), "viewport class")[1]!)
  const [, contentBase, contentH, contentV] = need(/"(flex)",\s*orientation === "horizontal" \? "([^"]+)" : "([^"]+)"/.exec(text), "content classes")
  const [, itemBase, itemH, itemV] = need(/data-slot="carousel-item"\s*className=\{cn\(\s*"([^"]+)",\s*orientation === "horizontal" \? "([^"]+)" : "([^"]+)"/.exec(text), "item classes")
  const navOf = (slot: string) => {
    const m = need(new RegExp(`data-slot="${slot}"[\\s\\S]*?cn\\(\\s*"([^"]+)",\\s*orientation === "horizontal"\\s*\\? "([^"]+)"\\s*: "([^"]+)"`).exec(text), `${slot} classes`)
    return { base: m[1]!, h: m[2]!, v: m[3]! }
  }
  const navs = { previous: navOf("carousel-previous"), next: navOf("carousel-next") }
  // Button renders cn(buttonVariants({ variant, size, className })).
  const btn = (variant: string, size: string, extra = "") => button.cn(button.build({ variant, size }).join(" "), extra)
  const nav = (side: "previous" | "next", o: Orientation, variant: string, size: string) => btn(variant, size, `${navs[side].base} ${o === "horizontal" ? navs[side].h : navs[side].v}`)
  const content = (o: Orientation) => split(`${contentBase} ${o === "horizontal" ? contentH : contentV}`)
  const item = (o: Orientation) => split(`${itemBase} ${o === "horizontal" ? itemH : itemV}`)
  const variants = Object.keys(button.variants.variant!)
  const sizes = Object.keys(button.variants.size!)
  const lists = [root, viewport, ...(["horizontal", "vertical"] as const).flatMap((o) => [content(o), item(o), ...variants.flatMap((v) => sizes.flatMap((s) => [nav("previous", o, v, s), nav("next", o, v, s)]))]), ...variants.flatMap((v) => sizes.map((s) => btn(v, s)))]
  const code = await componentCode(repo, lists, undefined, { composition: true })
  return { ...code, root, viewport, content, item, nav, button: (v, s) => btn(v, s), variants, sizes }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface CarouselShape {
  orientation: Orientation
  variant: string
  size: string
  slides: number
  previous?: boolean
  next?: boolean
  /** Disabled navigation buttons (Embla scroll state). */
  previousDisabled?: boolean
  nextDisabled?: boolean
}

/** A navigation button as Button renders it (base-ui Button: disabled and data-disabled when disabled). */
function navElement(code: CarouselCode, side: "previous" | "next", s: CarouselShape, evaluated: boolean): ElementSpec {
  const disabled = side === "previous" ? s.previousDisabled : s.nextDisabled
  return {
    ...(evaluated ? { part: `part.${side}` } : {}),
    tag: "button",
    classes: code.nav(side, s.orientation, s.variant, s.size),
    attrs: { type: "button", "data-slot": `carousel-${side}`, tabindex: "0", ...(disabled ? { disabled: "", "data-disabled": "" } : {}) },
    children: [{ tag: "svg", classes: [] }, { tag: "span", classes: ["sr-only"] }],
  }
}

/** The root region, the viewport, the slide container and its slides, then the navigation. */
export function carouselTree(code: CarouselCode, s: CarouselShape): ElementSpec {
  const slides: ElementSpec[] = Array.from({ length: s.slides }, (_, i) => ({ ...(i === 0 ? { part: "part.item" } : {}), tag: "div", classes: code.item(s.orientation), attrs: { role: "group", "aria-roledescription": "slide", "data-slot": "carousel-item" } }))
  return {
    part: "part.root",
    tag: "div",
    classes: code.root,
    attrs: { role: "region", "aria-roledescription": "carousel", "data-slot": "carousel" },
    children: [
      { part: "part.viewport", tag: "div", classes: code.viewport, attrs: { "data-slot": "carousel-content" }, children: [{ part: "part.content", tag: "div", classes: code.content(s.orientation), children: slides }] },
      ...(s.previous === false ? [] : [navElement(code, "previous", s, true)]),
      ...(s.next === false ? [] : [navElement(code, "next", s, true)]),
    ],
  }
}

export function carouselAssignmentTree(code: CarouselCode, a: CanonicalAssignment): ElementSpec {
  const disabled = flag(a, "state:state.disabled")
  return carouselTree(code, {
    orientation: a.props.get("prop.orientation") as Orientation,
    variant: a.props.get("prop.button-variant")!,
    size: a.props.get("prop.button-size")!,
    slides: 2,
    previous: flag(a, "part:part.previous"),
    next: flag(a, "part:part.next"),
    previousDisabled: disabled,
    nextDisabled: disabled,
  })
}

/** The slide gutter is the inline start padding of a horizontal carousel and the block start padding of a vertical one. */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (part === "part.previous" || part === "part.next") return flag(a, `part:${part}`)
  if (part !== "part.item") return true
  return (property === "padding-inline-start") === (a.props.get("prop.orientation") === "horizontal")
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: every navigation button equals a standalone Button of the same
 * variant and size apart from Carousel's radius (Button owns the rest); the slide gutter by
 * orientation and direction for one, three and five slides; and the navigation's scroll states
 * (at the start, in the middle, at the end, and neither, as with one slide or a loop).
 */
export function carouselScenarios(code: CarouselCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const values: Record<string, unknown>[] = []
  for (const orientation of ["horizontal", "vertical"] as const)
    for (const variant of code.variants)
      for (const size of code.sizes)
        for (const disabled of [false, true]) {
          const s: CarouselShape = { orientation, variant, size, slides: 1, previousDisabled: disabled, nextDisabled: disabled }
          const nav = code.elements(carouselTree(code, s), LTR)
          const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.previous", tag: "button", classes: code.button(variant, size), attrs: { type: "button", "data-slot": "button", ...(disabled ? { disabled: "", "data-disabled": "" } : {}) }, children: [{ tag: "svg", classes: [] }, { tag: "span", classes: ["sr-only"] }] }] }, LTR)
          const differing = BUTTON_PROPERTIES.filter((p) => json(nav, `part.previous|${p}`) !== json(alone, `part.previous|${p}`))
          values.push({ scenario: "navigation equals Button", orientation, variant, size, disabled, status: differing.length ? "mismatch" : "match", ...(differing.length ? { differing } : {}) })
        }
  for (const orientation of ["horizontal", "vertical"] as const)
    for (const dir of ["ltr", "rtl"] as const)
      for (const slides of [1, 3, 5]) {
        const m = code.elements(carouselTree(code, { orientation, variant: "outline", size: "icon-sm", slides }), { dark: false, dir } as CodeState)
        values.push({ scenario: "slide gutter", orientation, dir, slides, status: "recorded", inlineStart: json(m, "part.item|padding-inline-start"), inlineEnd: json(m, "part.item|padding-inline-end"), blockStart: json(m, "part.item|padding-block-start") })
      }
  for (const [position, previousDisabled, nextDisabled] of [["start", true, false], ["middle", false, false], ["end", false, true], ["not scrollable", true, true], ["loop", false, false]] as const) {
    const m = code.elements(carouselTree(code, { orientation: "horizontal", variant: "outline", size: "icon-sm", slides: 3, previousDisabled, nextDisabled }), LTR)
    values.push({ scenario: "scroll state", position, status: "recorded", previousOpacity: json(m, "part.previous|opacity"), nextOpacity: json(m, "part.next|opacity"), previousPointerEvents: json(m, "part.previous|pointer-events") })
  }
  return { coverage: "representative", values }
}

export function carouselCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CarouselCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "slides", noStates: "rest" }, classes: () => [], tree: (a) => carouselAssignmentTree(code, a), applies, expectedFlags: ["dark", "disabled"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream carousel.tsx with button.tsx) of Carousel's own requirements (the slide gutter by orientation and the navigation buttons' radius) in a carousel of two slides with previous and next present or not, over both orientations, every navigation Button variant and size, both color modes and directions, and the navigation's disabled scroll state. Button owns the rest of the navigation's appearance (representative equality scenarios). Scrolling, snapping, dragging, looping and the scroll state itself are Embla's runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "embla-carousel-react 8.5.2 (installed exactly as the pinned upstream lockfile resolves it); the server markup before Embla initializes has both buttons disabled.", "Both navigation buttons share the evaluated disabled state; scenarios cover each boundary."],
    deferred: [
      { context: "scrolling", note: "Scroll position, snapping, slides per view, dragging, touch, looping, plugins and the canScrollPrev and canScrollNext state are Embla runtime behavior (Step 7)." },
      { context: "keyboard and focus", note: "Arrow-key scrolling (captured on the root), focus of off-screen slides and reduced motion are Step 7." },
    ],
    notes: ["The content's negative margin (-ml-4, -mt-4) offsets the gutter; margins are outside the property vocabulary and not compared.", "pl-4 and -left-12, -right-12 are physical (OI-002); rounded-full is an infinite radius (OI-013).", "The navigation's absolute position and the vertical rotate-90 are not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: carouselScenarios(code),
  }, options)
}

export const carouselFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "slides", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { CarouselItem: ["part.item"], CarouselPrevious: ["part.previous"], CarouselNext: ["part.next"] }

export const carouselFigmaReport = (input: ComponentInputs) => figmaParityReport(input, carouselFigmaAdapter)
