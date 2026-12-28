// Sonner parity adapters: the pinned upstream sonner.tsx, a Toaster configuring sonner 2.0.8.
// Sonner renders the toasts and styles them with its own stylesheet (owned by the sonner package,
// digest-pinned, not evaluated). Shadgentic governs only what the wrapper supplies: the theme it
// passes (next-themes), the type icons and their classes, the CSS variables of the mapped colors and
// radius, and the toast class name (cn-toast, inert: DSC-135). The evaluator compares the icons'
// Tailwind classes; the variable mapping is checked as configuration against the code binding's
// token variables. Toast queueing, timers, stacking, swiping and promises are sonner runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import { codeParityReport, type ComponentInputs } from "./shared.ts"

export const SONNER_SOURCE = "apps/website/src/components/ui/sonner.tsx"
/** Upstream sources the Sonner evidence reads besides sonner.tsx (its cache key): none. */
export const SONNER_SOURCES: string[] = []
/** Installed packages whose rendering the evidence describes: their exact versions join the cache key. */
export const SONNER_PACKAGES = ["sonner", "next-themes"]
/** The pinned stylesheet sonner 2.0.8 ships (and injects at runtime): owned by sonner, not evaluated. */
export const SONNER_STYLESHEET = { path: "sonner/dist/styles.css", sha256: "8de8bfdfd239eacd5fbdbac152096735dc8e9dac32da5fcf7ddae6dd08e54a80" }

export const SONNER_PROPERTIES: [string, string][] = [["part.icon", "icon-size"]]

/**
 * The CSS variables the wrapper sets on the toaster and the toast property sonner's stylesheet
 * draws with each ([data-sonner-toast][data-styled=true]: background, color, border and
 * border-radius; checked against the pinned stylesheet by the tests).
 */
export const SONNER_VARIABLES: Record<string, [string, string]> = {
  "--normal-bg": ["part.toast", "background-color"],
  "--normal-text": ["part.toast", "foreground-color"],
  "--normal-border": ["part.toast", "border-color"],
  "--border-radius": ["part.toast", "radius"],
}

export const ICON_TYPES = ["success", "info", "warning", "error", "loading"]
const ICONS: Record<string, string> = { success: "CircleCheckIcon", info: "InfoIcon", warning: "TriangleAlertIcon", error: "OctagonXIcon", loading: "Loader2Icon" }

/** Theme, position and direction: attributes no rule of sonner.tsx reads (exhaustive independence test). */
export const SONNER_FIXED_PROPS = [
  { id: "prop.theme", value: "system", reason: "The theme sets data-sonner-theme, which only sonner's stylesheet reads (not evaluated); no rule of sonner.tsx reads it, so light and dark change no compared value (exhaustive independence test)." },
  { id: "prop.position", value: "bottom-right", reason: "The position sets data-x-position and data-y-position, which only sonner's stylesheet reads; no rule of sonner.tsx reads them (exhaustive independence test)." },
  { id: "prop.dir", value: "auto", reason: "The stack's dir attribute follows the document (the direction context is enumerated); no rule of sonner.tsx reads it (exhaustive independence test)." },
]

export const SONNER_FIXED_PARTS = ["part.toast", "part.title", "part.description", "part.action", "part.cancel", "part.close"].map((id) => ({
  id,
  reason: "One toast with its title, description, action, cancel and close: only the icon's size is compared, and no rule of sonner.tsx reads another part's presence, so the part's absence changes no compared value (exhaustive independence test).",
}))

export interface SonnerConfiguration {
  /** The wrapper's toaster className. */
  toaster: string[]
  /** toastOptions.classNames.toast. */
  toastClass: string[]
  /** The style object: CSS variable to its value. */
  style: Record<string, string>
  /** The theme default the wrapper passes when next-themes has none. */
  themeDefault: string
  /** The svg classes of each type's icon. */
  icons: Record<string, string[]>
}
export type SonnerCode = ComponentCode & SonnerConfiguration

const read = (text: string, pattern: RegExp, what: string) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`${SONNER_SOURCE}: ${what} cannot be read statically.`)
  return m[1]!
}
const list = (s: string) => s.split(/\s+/).filter(Boolean)

/** The wrapper's configuration, read statically from the pinned sonner.tsx. */
export function sonnerConfiguration(text: string): SonnerConfiguration {
  const style = Object.fromEntries([...read(text, /style=\{\s*\{([\s\S]*?)\}\s*as React\.CSSProperties/, "the style object").matchAll(/"(--[a-z-]+)":\s*"([^"]+)"/g)].map((m) => [m[1]!, m[2]!]))
  const icons = Object.fromEntries(ICON_TYPES.map((t) => [t, list(read(text, new RegExp(`${t}:\\s*\\(\\s*<${ICONS[t]} className="([^"]+)"`), `the ${t} icon`))]))
  return {
    toaster: list(read(text, /className="([^"]+)"\s*icons=/, "the toaster className")),
    toastClass: list(read(text, /classNames:\s*\{\s*toast:\s*"([^"]+)"/, "toastOptions.classNames.toast")),
    style,
    themeDefault: read(text, /const \{ theme = "([a-z]+)" \} = useTheme\(\)/, "the theme default"),
    icons,
  }
}

export async function loadSonnerCode(repo: string): Promise<SonnerCode> {
  const config = sonnerConfiguration(readFileSync(join(repo, SONNER_SOURCE), "utf8"))
  const code = await componentCode(repo, [config.toaster, config.toastClass, ...Object.values(config.icons)], undefined, { composition: true })
  return { ...code, ...config }
}

export interface SonnerShape {
  type: string
  expanded: boolean
  front: boolean
  /** Fixed in the enumeration; the independence test renders the others. */
  theme?: string
  position?: string
  dir?: string
  /** Fixed parts, all present in the enumeration; the independence test removes each. */
  toast?: boolean
  title?: boolean
  description?: boolean
  action?: boolean
  cancel?: boolean
  close?: boolean
}

/**
 * body > section > ol toaster > li toast > (close, icon > svg, content > (title, description),
 * cancel, action): sonner 2.0.8's structure with the wrapper's classes and variables (rendered on
 * the client only; the server renders the empty section).
 */
export function sonnerTree(code: SonnerCode, s: SonnerShape): ElementSpec {
  const has = (x: boolean | undefined) => x !== false
  const [y, x] = (s.position ?? "bottom-right").split("-")
  const typed: Record<string, string> = s.type === "default" ? {} : { "data-type": s.type }
  const button = (part: string, attrs: Record<string, string>): ElementSpec => ({ part, tag: "button", classes: [], attrs: { "data-button": "", ...attrs } })
  const toast: ElementSpec = {
    part: "part.toast", tag: "li", classes: code.toastClass,
    attrs: { "data-sonner-toast": "", "data-styled": "true", "data-mounted": "true", "data-visible": "true", "data-expanded": String(s.expanded), "data-front": String(s.front), "data-y-position": y!, "data-x-position": x!, ...typed },
    children: [
      ...(has(s.close) ? [{ part: "part.close", tag: "button", classes: [], attrs: { "data-close-button": "", "aria-label": "Close toast" } }] : []),
      ...(ICON_TYPES.includes(s.type) ? [{ tag: "div", classes: [], attrs: { "data-icon": "" }, children: [{ part: "part.icon", tag: "svg", classes: code.icons[s.type]!, attrs: { "aria-hidden": "true" } }] }] : []),
      { tag: "div", classes: [], attrs: { "data-content": "" }, children: [...(has(s.title) ? [{ part: "part.title", tag: "div", classes: [], attrs: { "data-title": "" } }] : []), ...(has(s.description) ? [{ part: "part.description", tag: "div", classes: [], attrs: { "data-description": "" } }] : [])] },
      ...(has(s.cancel) ? [button("part.cancel", { "data-cancel": "" })] : []),
      ...(has(s.action) ? [button("part.action", { "data-action": "" })] : []),
    ],
  }
  const toaster: ElementSpec = {
    part: "part.toaster", tag: "ol", classes: code.toaster, style: code.style,
    attrs: { "data-sonner-toaster": "", "data-sonner-theme": s.theme ?? "light", "data-y-position": y!, "data-x-position": x!, ...(s.dir && s.dir !== "auto" ? { dir: s.dir } : {}) },
    children: has(s.toast) ? [toast] : [],
  }
  return { tag: "body", classes: [], children: [{ tag: "section", classes: [], attrs: { "aria-label": "Notifications alt+T", "aria-live": "polite" }, children: [toaster] }] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true
export const sonnerShapeOf = (a: CanonicalAssignment): SonnerShape => ({ type: a.props.get("prop.type")!, expanded: flag(a, "state:state.expanded"), front: flag(a, "state:state.front") })

/** The wrapper draws an icon only for the five icon types. */
const applies = (a: CanonicalAssignment, part: string) => part !== "part.icon" || ICON_TYPES.includes(a.props.get("prop.type")!)

/**
 * Configuration (Shadgentic-controlled surface): each CSS variable the wrapper sets, the token whose
 * variable it references (the code binding's token variables) and the contract's binding of the toast
 * property sonner's stylesheet draws with it; the theme default the wrapper passes; the class names.
 */
export function sonnerConfigurationScenarios(code: SonnerConfiguration, component: Record<string, any>, codeBinding: Record<string, any>) {
  const tokenOf = new Map(((codeBinding.tokens ?? []) as Record<string, any>[]).filter((t) => t.transform?.name === "css-variable").map((t) => [`var(${t.transform.params.name})`, t.token as string]))
  const bound = (part: string, property: string) => ((component.tokenBindings ?? []) as Record<string, any>[]).find((b) => b.part === part && b.property === property && !b.when)?.token as string | undefined
  const values: Record<string, unknown>[] = Object.entries(SONNER_VARIABLES).map(([variable, [part, property]]) => {
    const declared = code.style[variable]
    const token = declared ? tokenOf.get(declared) : undefined
    const contract = bound(part, property)
    return { scenario: `${variable} draws the toast's ${property}`, variable, declared: declared ?? null, token: token ?? null, contract: contract ?? null, status: declared && token && token === contract ? "same" : "differs" }
  })
  const extra = Object.keys(code.style).filter((v) => !(v in SONNER_VARIABLES))
  values.push({ scenario: "no other variable is set", status: extra.length ? "differs" : "same", ...(extra.length ? { extra } : {}) })
  values.push({ scenario: "theme passed to sonner", value: `next-themes theme, ${code.themeDefault} when unset`, status: code.themeDefault === "system" ? "same" : "differs" })
  return { coverage: "configuration", stylesheet: SONNER_STYLESHEET, values }
}

export function sonnerCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SonnerCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: SONNER_PROPERTIES, labels: { noParts: "toast", noStates: "stacked" }, classes: () => [], tree: (a) => sonnerTree(code, sonnerShapeOf(a)), applies, expectedFlags: ["dark", "hover"] }, {
    scope: "Static code parity of the Shadgentic-controlled surface of the pinned upstream sonner.tsx: the Tailwind compilation of the wrapper's type icons in a toast of sonner 2.0.8's structure (sonner's own stylesheet is not evaluated), over every type, expanded or stacked and frontmost or not, in both color modes and directions; the CSS variables the wrapper sets are checked as configuration against the tokens' variables. The toasts' layout, colors, spacing and motion are sonner's (owned by the sonner package, digest-pinned). Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      `sonner 2.0.8 and next-themes 0.4.6 installed (exact versions in the cache key); sonner's stylesheet ${SONNER_STYLESHEET.path} sha256 ${SONNER_STYLESHEET.sha256}, read by its [data-sonner-toast][data-styled=true] rules with the variables the wrapper sets.`,
      "Sonner renders the toaster's list and toasts on the client only (the server renders the empty labelled section): the structure is sonner's, as its source renders it.",
      "One toast in the enumeration; further toasts are siblings sonner positions at runtime.",
    ],
    deferred: [
      { context: "notification lifecycle", note: "The toast function, queueing, durations and their pausing, visibleToasts, the hotkey, promises and dismissal are sonner runtime and the application's (Step 7)." },
      { context: "presentation owned by sonner", note: "Layout, spacing, the buttons' styles, shadows, stacking, motion and swiping are sonner's stylesheet and runtime (owned by sonner, not evaluated); rich colors, inverted toasts and the dark close button's hover use sonner's palette, not the mapped tokens (DSC-136)." },
    ],
    notes: [
      "toastOptions.classNames.toast is cn-toast, a class no stylesheet of the website defines (upstream defines it in its style-nova.css registry style: rounded-2xl), so it changes nothing; the radius comes from --border-radius (DSC-135).",
      "The toaster's className (toaster group) declares no styles.",
      "The loading icon spins (animate-spin); the animation is a declaration, not compared.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.icon"] },
    representative: sonnerConfigurationScenarios(code, input.component, input.codeBinding),
    fixedParts: SONNER_FIXED_PARTS,
    fixedProps: SONNER_FIXED_PROPS,
  }, options)
}
