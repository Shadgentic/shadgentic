// Browser check of the static code parity (OI-014): runs every registered code parity report and
// collects the element trees it evaluates, each with its state and the values the static evaluator
// read, as cases a browser can render (apps/website/e2e/parity.e2e.mts). Interaction states are kept
// as the evaluator reads them: hover and active document-wide, focus on the tree's focused element
// (data-sg-focused), for the browser to force. Each component keeps its first CASES_PER_COMPONENT
// distinct cases per interaction state, in enumeration order (kept as they come, so memory stays
// bounded on CI runners), and beyond that each case carrying an attribute value, or a sequence of
// the root's children, that no kept case has (an add-on with data-align="block-start" before an
// input, say), so a composition enumerated late is still checked. Written to the file one case per
// line.
//
//   node scripts/browser-cases.ts <out.json>

import { appendFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import type { CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import type { CssVal } from "../src/code/values.ts"
import { codeTreeObserver } from "../src/components/shared.ts"
import { parityEvidence } from "../src/parity-evidence.ts"

export const CASES_PER_COMPONENT = 150
/** Cases in an interaction state cost a DevTools round trip each: fewer per component and state. */
export const CASES_PER_STATE = 60

export interface Expectation {
  /** Index of the element in the case's markup (data-sg-el). */
  el: number
  part: string
  property: string
  value: CssVal
}

export interface BrowserCase {
  component: string
  dark: boolean
  dir: "ltr" | "rtl"
  /** Interaction states, forced in the browser: hover and active on every element, focus on the focused one. */
  hover: boolean
  pressed: boolean
  focusVisible: boolean
  /** Whether the evaluator read focus on the tree's focused element (composition) or document-wide. */
  composition: boolean
  /** The media queries the static evaluator took as matching: the browser renders at a width where exactly those match. */
  media: readonly string[]
  html: string
  expect: Expectation[]
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

/** The tree as markup; each element with a part carries data-sg-el, its index. Undefined for trees a browser can't show at rest. */
export function markup(tree: ElementSpec): { html: string; parts: Map<string, number> } | undefined {
  const parts = new Map<string, number>()
  let n = 0
  let ok = true
  const render = (e: ElementSpec): string => {
    if (e.borderFrom || e.pseudo) ok = false
    const attrs: string[] = []
    if (e.classes.length) attrs.push(`class="${escape(e.classes.join(" "))}"`)
    for (const [k, v] of Object.entries(e.attrs ?? {})) attrs.push(`${k}="${escape(v)}"`)
    if (e.focused) attrs.push("data-sg-focused")
    if (e.style) attrs.push(`style="${escape(Object.entries(e.style).map(([k, v]) => `${k}: ${v}`).join("; "))}"`)
    if (e.part && !parts.has(e.part)) {
      parts.set(e.part, n)
      attrs.push(`data-sg-el="${n++}"`)
    }
    const open = `<${e.tag}${attrs.length ? ` ${attrs.join(" ")}` : ""}>`
    return ["input", "img", "br", "hr"].includes(e.tag) ? open : `${open}${(e.children ?? []).map(render).join("")}</${e.tag}>`
  }
  const html = render(tree)
  return ok ? { html, parts } : undefined
}

const stateOf = (s: CodeState) => `${s.hover ? "hover" : ""}${s.pressed ? "+pressed" : ""}${s.focusVisible ? "+focus" : ""}` || "rest"

export async function collect(root: string): Promise<BrowserCase[]> {
  const byComponent = new Map<string, Map<string, BrowserCase>>()
  const attributes = new Map<string, Set<string>>()
  codeTreeObserver.observe = (component, tree, state, values, media, composition) => {
    const m = markup(tree)
    if (!m) return
    const key = `${state.dark}|${state.dir}|${media.join(",")}|${m.html}`
    const group = `${component}|${stateOf(state)}`
    const cases = byComponent.get(group) ?? byComponent.set(group, new Map()).get(group)!
    const seen = attributes.get(group) ?? attributes.set(group, new Set()).get(group)!
    // Attribute values of the tree other than classes, styles and the part indices, and the root's children.
    const own = new Set([...m.html.matchAll(/ ([\w-]+)="([^"]*)"/g)].filter(([, k]) => !["class", "style", "data-sg-el"].includes(k!)).map(([, k, v]) => `${k}=${v}`))
    own.add(`children=${(tree.children ?? []).map((c) => c.tag + Object.entries(c.attrs ?? {}).map(([k, v]) => `[${k}=${v}]`).join("")).join(",")}`)
    if (cases.has(key) || (cases.size >= (stateOf(state) === "rest" ? CASES_PER_COMPONENT : CASES_PER_STATE) && [...own].every((a) => seen.has(a)))) return
    for (const a of own) seen.add(a)
    const expect: Expectation[] = []
    for (const [k, v] of values) {
      const [part, property] = k.split("|") as [string, string]
      const el = m.parts.get(part)
      if (v?.value && el !== undefined) expect.push({ el, part, property, value: v.value })
    }
    cases.set(key, { component, dark: state.dark, dir: state.dir, hover: state.hover, pressed: state.pressed, focusVisible: state.focusVisible, composition, media, html: m.html, expect })
  }
  try {
    await parityEvidence(root)
  } finally {
    delete codeTreeObserver.observe
  }
  return [...byComponent].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([, cases]) => [...cases.values()])
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const target = process.argv[2]
  if (!target) throw new Error("usage: node scripts/browser-cases.ts <out.json>")
  const cases = await collect(fileURLToPath(new URL("..", import.meta.url)))
  // One case per line: no single string holds every case.
  writeFileSync(target, "")
  for (const c of cases) appendFileSync(target, `${JSON.stringify(c)}\n`)
  process.stdout.write(`${cases.length} cases from ${new Set(cases.map((c) => c.component)).size} components\n`)
}
