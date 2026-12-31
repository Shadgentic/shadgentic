// Governed CSS output (M2). The only CSS Shadgentic writes: the custom-property declarations that
// the code binding maps to a token (`css-variable` transforms, and `css-ratio`: the token over another
// token as a unitless number, such as a line height over its font size), in `:root` (light) and `.dark`
// (dark), and only where the token's canonical value changes. Every other byte of the stylesheet is
// left as it is. A declaration that is derived (calc, var), not in parity before the change, or
// missing where the new value would need one is surfaced, not rewritten.

import { ACHROMATIC_CHROMA_EPSILON, compareValues, convert, customProperties, parseCssValue, resolveConfiguration, round6, selectVariant, type ResolvedValue, type TokenModel } from "@shadgentic/tokens"
import type { InputDocument } from "@shadgentic/validation"
import { CANONICAL, canonicalResolvers, COLOR_MODE, MODES, modelOf } from "./review.ts"
import { SPECIFICATION_FILES } from "./specification.ts"
import { themeLines } from "./tailwind-adapter.ts"

type Obj = Record<string, any>
const BLOCK = { light: ":root", dark: ".dark" } as const

export interface CssEdit {
  selector: string
  name: string
  token: string
  before: string
  after: string
}

export interface CssResult {
  css: string
  edits: CssEdit[]
  surfaced: string[]
}

const fixed = (x: number, digits: number) => String(Number(round6(x).toFixed(digits)))

/**
 * A resolved value as CSS text in the form the stylesheet already uses (oklch colors; the existing
 * unit), with `digits` decimals. The writer takes the fewest digits whose text is still in parity.
 */
export function cssText(v: ResolvedValue, existing: string, digits = 6): string | undefined {
  if (v.type === "color") {
    const [l, c, h] = convert(v.color, "oklch").components
    const hue = Number.isNaN(h) || c < ACHROMATIC_CHROMA_EPSILON ? "0" : fixed(h, digits)
    const alpha = round6(v.color.alpha)
    return `oklch(${fixed(l, digits)} ${fixed(c, digits)} ${hue}${alpha === 1 ? "" : ` / ${alpha}`})`
  }
  if (v.type === "dimension") {
    const unit = /rem$/.test(existing) ? "rem" : "px"
    const px = v.dimension.unit === "rem" ? v.dimension.value * 16 : v.dimension.unit === "px" ? v.dimension.value : undefined
    if (px === undefined) return undefined
    return `${fixed(unit === "rem" ? px / 16 : px, digits)}${unit}`
  }
  if (v.type === "fontWeight") return String(v.fontWeight)
  if (v.type === "number") return fixed(v.number, digits)
  return undefined
}

type Resolvers = ReturnType<typeof canonicalResolvers>
type Resolver = Resolvers["light"]
const governed = (m: Obj) => m.transform?.name === "css-variable" || m.transform?.name === "css-ratio"
const pxOf = (v: ResolvedValue | undefined) => (v?.type !== "dimension" ? undefined : v.dimension.unit === "rem" ? v.dimension.value * 16 : v.dimension.unit === "px" ? v.dimension.value : undefined)
const resolved = (r: Resolver, id: string) => {
  const v = r?.resolve(id)
  return v?.status === "resolved" ? v.value : undefined
}
/** The px value of a css-ratio's per token in a mode. */
const perPx = (m: Obj, r: Resolver) => (m.transform.name === "css-ratio" ? pxOf(resolved(r, m.transform.params.per as string)) : undefined)
/** A declared value in its token's own terms: a css-ratio's number times its per token. */
function asToken(m: Obj, declared: ResolvedValue, r: Resolver): ResolvedValue | undefined {
  if (m.transform.name !== "css-ratio") return declared
  const per = perPx(m, r)
  return declared.type === "number" && per !== undefined ? { type: "dimension", dimension: { value: declared.number * per, unit: "px" } } : undefined
}
/** Whether the mapping declares the same text for two (token value, resolver) pairs: the token and, for a ratio, its per token. */
const sameDeclared = (m: Obj, a: ResolvedValue, ra: Resolver, b: ResolvedValue, rb: Resolver) =>
  compareValues(a, b).status === "match" && (m.transform.name !== "css-ratio" || perPx(m, ra) === perPx(m, rb))
/** The shortest CSS text that declares the token value exactly (`existing` keeps the stylesheet's unit). */
function exactText(m: Obj, v: ResolvedValue, r: Resolver, existing: string, vars: ReadonlyMap<string, string> = new Map()): string | undefined {
  const per = perPx(m, r)
  const value = pxOf(v)
  // A ratio is checked in px, so it takes as many decimals as the px tolerance needs.
  const texts = m.transform.name === "css-ratio"
    ? (per && value !== undefined ? [3, 4, 5, 6, 7, 8, 9, 10].map((d) => String(Number((value / per).toFixed(d)))) : [])
    : [3, 4, 5, 6].map((d) => cssText(v, existing, d)).map((t) => (t !== undefined && m.transform.params?.unit === "%" ? `${t}%` : t))
  return texts.find((t) => {
    const parsed = t === undefined ? undefined : parseCssValue(t, vars)
    const token = parsed?.ok ? asToken(m, parsed.value, r) : undefined
    return !!token && compareValues(v, token).status === "match"
  })
}

/**
 * The variable a mapping follows in each mode: the token is a plain reference to another token the
 * binding declares as a variable (a company's shadcn token following its readable token). Such a
 * declaration is `var(--target)`, so it follows the target without being rewritten.
 */
function followers(model: TokenModel, codeBinding: Obj) {
  const variableOf = new Map(((codeBinding.tokens ?? []) as Obj[]).filter((m) => governed(m) && m.transform.name === "css-variable" && !m.transform.params?.unit).map((m) => [m.token as string, m.transform.params.name as string]))
  const selections = (Object.keys(MODES) as (keyof typeof MODES)[]).map((mode) => {
    const c = resolveConfiguration(model, CANONICAL, { [COLOR_MODE]: MODES[mode] })
    return [mode, c.ok ? new Map(c.selection) : undefined] as const
  })
  return (m: Obj, mode: keyof typeof MODES): string | undefined => {
    if (!variableOf.has(m.token)) return undefined
    const selection = selections.find(([x]) => x === mode)![1]
    const token = model.tokens.get(m.token)
    const v = token && selection ? selectVariant(token, selection) : undefined
    const target = v && "value" in v && typeof (v.value as Obj).alias === "string" ? ((v.value as Obj).alias as string) : undefined
    return target && target !== m.token ? variableOf.get(target) : undefined
  }
}

function blockRange(css: string, selector: string): { start: number; end: number } | undefined {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const m = new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)
  if (!m) return undefined
  const start = m.index + m[0].indexOf("{") + 1
  return { start, end: start + m[2]!.length }
}

/** The stylesheet with one custom property's value in one block replaced. */
/** The stylesheet with one declaration in one block given new text. */
export function redeclare(css: string, selector: string, name: string, text: string): string {
  const range = blockRange(css, selector)!
  const decl = new RegExp(`(\\n\\s*${name.replace(/[-]/g, "\\-")}\\s*:\\s*)([^;]+)(;)`)
  return css.slice(0, range.start) + css.slice(range.start, range.end).replace(decl, (_, a: string, _v: string, b: string) => `${a}${text}${b}`) + css.slice(range.end)
}

/** The stylesheet with a declaration added at the end of one block, indented like the others there. */
function declare(css: string, selector: string, name: string, text: string): string {
  const range = blockRange(css, selector)!
  const body = css.slice(range.start, range.end)
  const indent = /\n([ \t]+)--/.exec(body)?.[1] ?? "  "
  return `${css.slice(0, range.start)}${body.replace(/\s*$/, "")}\n${indent}${name}: ${text};\n${css.slice(range.end)}`
}

export function writeGovernedCss(css: string, codeBinding: Obj, before: readonly InputDocument[], after: readonly InputDocument[]): CssResult {
  const r = { before: canonicalResolvers(modelOf(before)), after: canonicalResolvers(modelOf(after)) }
  const follows = followers(modelOf(after), codeBinding)
  const followed = followers(modelOf(before), codeBinding)
  const edits: CssEdit[] = []
  const surfaced: string[] = []
  let out = css
  for (const m of (codeBinding.tokens ?? []) as Obj[]) {
    if (!governed(m)) continue
    const name = m.transform.params.name as string
    for (const mode of ["light", "dark"] as const) {
      const was = r.before[mode]?.resolve(m.token)
      const now = r.after[mode]?.resolve(m.token)
      if (was?.status !== "resolved" || now?.status !== "resolved") {
        if (was?.status !== now?.status) surfaced.push(`${name} (${mode}): ${m.token} does not resolve before and after`)
        continue
      }
      if (sameDeclared(m, was.value, r.before[mode], now.value, r.after[mode])) continue
      if (m.direction === "to-figma" || m.reversibility === "lossy") {
        surfaced.push(`${name} (${mode}): the code mapping of ${m.token} is not governed for writing`)
        continue
      }
      // Dark inherits :root unless .dark declares the property.
      const selector = mode === "dark" && !customProperties(out, BLOCK.dark).has(name) ? BLOCK.light : BLOCK[mode]
      if (selector !== BLOCK[mode]) {
        const light = r.after.light?.resolve(m.token)
        if (light?.status === "resolved" && sameDeclared(m, light.value, r.after.light, now.value, r.after.dark)) continue
        // The value now differs in dark: .dark gains its own declaration, written as :root writes it.
        const target = follows(m, "dark")
        const root = customProperties(out, BLOCK.light).get(name)
        const vars = new Map([...customProperties(out, BLOCK.light), ...customProperties(out, BLOCK.dark)])
        const text = target ? `var(${target})` : root !== undefined && !/var\(|calc\(/.test(root) ? exactText(m, now.value, r.after.dark, root, vars) : undefined
        if (!text || !blockRange(out, BLOCK.dark)) {
          surfaced.push(`${name} (dark): needs its own .dark declaration, which the stylesheet does not have`)
          continue
        }
        out = declare(out, BLOCK.dark, name, text)
        edits.push({ selector: BLOCK.dark, name, token: m.token, before: "", after: text })
        continue
      }
      const declared = customProperties(out, selector).get(name)
      if (declared === undefined) {
        surfaced.push(`${name} (${mode}): not declared in ${selector}${customProperties(out, "@theme inline").has(name) ? " (derived in @theme inline)" : ""}`)
        continue
      }
      // Still following the variable it is declared as: the target's own declaration carries the change.
      const target = follows(m, mode)
      if (target && declared === `var(${target})`) continue
      // Re-pointed at another token that has its own variable (a designer making a component follow a
      // different readable colour): the declaration follows the new variable instead of the old one.
      const previous = followed(m, mode)
      if (target && previous && declared === `var(${previous})`) {
        out = redeclare(out, selector, name, `var(${target})`)
        edits.push({ selector, name, token: m.token, before: declared, after: `var(${target})` })
        continue
      }
      const vars = new Map([...customProperties(out, BLOCK.light), ...(mode === "dark" ? customProperties(out, BLOCK.dark) : [])])
      const current = parseCssValue(declared, new Map())
      if (!current.ok || /var\(|calc\(/.test(declared)) {
        surfaced.push(`${name} (${mode}): the declaration "${declared}" is derived or unparsed; not rewritten`)
        continue
      }
      const currentToken = asToken(m, current.value, r.before[mode])
      if (!currentToken || compareValues(was.value, currentToken).status !== "match") {
        surfaced.push(`${name} (${mode}): "${declared}" was not in parity with ${m.token} before the change; not rewritten`)
        continue
      }
      const text = exactText(m, now.value, r.after[mode], declared, vars)
      if (!text) {
        surfaced.push(`${name} (${mode}): the new value of ${m.token} has no exact CSS form here`)
        continue
      }
      out = redeclare(out, selector, name, text)
      edits.push({ selector, name, token: m.token, before: declared, after: text })
    }
  }
  return { css: out, edits, surfaced }
}

/** The first line of a stylesheet Shadgentic generates. */
const GENERATED = "/* Generated by Shadgentic from the design-system contracts. Studio and `shadgentic check` govern every declaration. */\n"

/**
 * The stylesheet after a change. One as Shadgentic generated it is generated again from the contracts,
 * so it is exactly what init, check and propose expect, and it gains the declarations a change needs (a
 * value that now differs in dark, a new token's variable and class: `codeBindingAfter`). Any other
 * stylesheet is edited declaration by declaration.
 */
export function stylesheetAfter(css: string, codeBinding: Obj, before: readonly InputDocument[], after: readonly InputDocument[]): CssResult {
  // A new token's CSS variable is in the code binding of `after` (a review's applied documents).
  const bound = after.find((d) => d.path === SPECIFICATION_FILES.codeBinding)
  const codeBindingAfter = bound ? (JSON.parse(bound.content) as Obj) : codeBinding
  // Generated again only when nothing in it would be lost: no declarations, rules or comments of its own, and no edits out of parity.
  const skeleton = (t: string) => t.replace(/(--[a-z0-9-]+):[^;]*;/g, "$1:;")
  const all = new Set(((codeBinding.tokens ?? []) as Obj[]).map((m) => m.token as string))
  if (skeleton(css) !== skeleton(governedStylesheet(codeBinding, before).css) || verifyCss(css, codeBinding, before, all).length) {
    const out = writeGovernedCss(css, codeBinding, before, after)
    // A new token's variable has no declaration to edit here.
    const added = ((codeBindingAfter.tokens ?? []) as Obj[]).filter((m) => governed(m) && !all.has(m.token))
    return { ...out, surfaced: [...out.surfaced, ...added.map((m) => `${m.transform.params.name}: a new token's variable is written only into a stylesheet as Shadgentic generates it`)] }
  }
  const sheet = governedStylesheet(codeBindingAfter, after)
  const tokenOf = new Map(((codeBindingAfter.tokens ?? []) as Obj[]).filter(governed).map((m) => [m.transform.params.name as string, m.token as string]))
  const edits: CssEdit[] = []
  for (const selector of [BLOCK.light, BLOCK.dark, "@theme inline"]) {
    const was = customProperties(css, selector)
    const now = customProperties(sheet.css, selector)
    for (const name of new Set([...was.keys(), ...now.keys()]))
      if (was.get(name) !== now.get(name)) edits.push({ selector, name, token: tokenOf.get(name) ?? "", before: was.get(name) ?? "", after: now.get(name) ?? "" })
  }
  return { css: sheet.css, edits, surfaced: sheet.skipped }
}

/**
 * A governed stylesheet generated from the contracts (a company repository's starting point, M6):
 * every reversible `css-variable` mapping declared in `:root` with its light value, and in `.dark`
 * where the dark value differs, in the shortest exact form (rem for dimensions). Mappings with no
 * exact CSS form or no canonical value are returned as skipped.
 */
export function governedStylesheet(codeBinding: Obj, documents: readonly InputDocument[]): { css: string; skipped: string[] } {
  const model = modelOf(documents)
  const r = canonicalResolvers(model)
  const follows = followers(model, codeBinding)
  const blocks = { light: [] as string[], dark: [] as string[] }
  const skipped: string[] = []
  for (const m of (codeBinding.tokens ?? []) as Obj[]) {
    if (!governed(m) || m.direction === "to-figma" || m.reversibility === "lossy") continue
    const name = m.transform.params.name as string
    const light = r.light?.resolve(m.token)
    const dark = r.dark?.resolve(m.token)
    if (light?.status !== "resolved" || dark?.status !== "resolved") {
      skipped.push(`${name}: ${m.token} has no canonical value`)
      continue
    }
    const text = (mode: keyof typeof MODES, v: ResolvedValue) => {
      const target = follows(m, mode)
      return target ? `var(${target})` : exactText(m, v, r[mode], "rem")
    }
    const [l, d] = [text("light", light.value), text("dark", dark.value)]
    if (!l || !d) {
      skipped.push(`${name}: ${m.token} has no exact CSS form`)
      continue
    }
    blocks.light.push(`  ${name}: ${l};`)
    if (l !== d || !sameDeclared(m, light.value, r.light, dark.value, r.dark)) blocks.dark.push(`  ${name}: ${d};`)
  }
  const block = (selector: string, lines: string[]) => `${selector} {\n${lines.join("\n")}\n}\n`
  // Tailwind reads the tokens through @theme inline (src/tailwind-adapter.ts); the app imports this sheet after tailwindcss.
  const theme = themeLines(codeBinding, documents).map((l) => `  ${l}`)
  return { css: `${GENERATED}${block(BLOCK.light, blocks.light)}${blocks.dark.length ? `\n${block(BLOCK.dark, blocks.dark)}` : ""}${theme.length ? `\n${block("@theme inline", theme)}` : ""}`, skipped }
}

/**
 * Code verification: every CSS declaration the code binding maps for the given tokens (and their
 * dependents) equals the canonical value in light and dark. Returns the differences.
 */
export function verifyCss(css: string, codeBinding: Obj, documents: readonly InputDocument[], tokens: ReadonlySet<string>): string[] {
  const r = canonicalResolvers(modelOf(documents))
  const out: string[] = []
  // The stylesheet's declarations, read once: dark inherits :root unless .dark declares the property.
  const light = new Map([...customProperties(css, "@theme inline"), ...customProperties(css, BLOCK.light)])
  const declarations = { light, dark: new Map([...light, ...customProperties(css, BLOCK.dark)]) }
  for (const m of (codeBinding.tokens ?? []) as Obj[]) {
    // A ratio also depends on its per token (a font size change rewrites its line height ratio).
    if (!governed(m) || !(tokens.has(m.token) || (m.transform.name === "css-ratio" && tokens.has(m.transform.params.per)))) continue
    const name = m.transform.params.name as string
    for (const mode of ["light", "dark"] as const) {
      const vars = declarations[mode]
      const v = r[mode]?.resolve(m.token)
      const declared = vars.get(name)
      const parsed = declared === undefined ? undefined : parseCssValue(declared, vars)
      if (v?.status !== "resolved") out.push(`${name} (${mode}): ${m.token} does not resolve`)
      else if (!parsed?.ok) out.push(`${name} (${mode}): no parseable declaration`)
      else if (!asToken(m, parsed.value, r[mode]) || compareValues(v.value, asToken(m, parsed.value, r[mode])!).status !== "match") out.push(`${name} (${mode}): "${declared}" differs from ${m.token}`)
    }
  }
  return out
}
