// Shared code side of component parity: a component's class lists, compiled by the installed
// Tailwind compiler, evaluated per element state through the explicit cascade, and read as
// canonical part and property values. Components supply only their class lists and, for parts
// other than the root, how a part's value is read from the declarations.

import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { customProperties } from "@shadgentic/tokens"
import { createCascade, leadingClass, type CodeState, type Computed, type ElementContext } from "./cascade.ts"
import { compileClasses } from "./tailwind.ts"
import { evaluate, type Evaluated } from "./values.ts"

/** CSS evaluation counts of one memoized execution (diagnostics and benchmarks). */
export interface EvaluationStats {
  requests: number
  evaluations: number
  /** Composed trees: element reads on a tree-level miss, and those computed (element-memo misses, OI-020). */
  elementRequests?: number
  elementEvaluations?: number
}

export type Evaluate = (raw: string | undefined) => Evaluated | undefined
/** Values of parts other than the root, from the computed declarations. `extra` is the component's own input (for Button, the size). */
export type PartReader = (declarations: Computed["declarations"], state: CodeState, ev: Evaluate, extra: string, set: (part: string, property: string, v: Evaluated | undefined) => void) => void

export interface ComponentCode {
  /** The media queries evaluated as matching (the declared viewport assumption). */
  viewportMedia: readonly string[]
  /** Composition: state conditions such as :focus-visible are read on the tree's focused element, not document-wide. */
  composition: boolean
  /** Every class of every class list, sorted. */
  candidates: string[]
  unsupportedSelectors: string[]
  /** Candidates none of whose declarations realizes a canonical property (layout, behavior, rendering), sorted. */
  unrepresentedClasses: string[]
  /** Reference evaluation: canonical (part, property) → evaluated code value, or undefined when the code sets nothing. */
  properties: (classes: readonly string[], state: CodeState, extra?: string) => Map<string, Evaluated | undefined>
  /**
   * A memoized evaluator for one verification execution, equal to `properties` for every input.
   * Evaluations are reused only when the class list, the exact set of applicable rules, color
   * mode, direction, icon slots and `extra` are all equal.
   */
  evaluator: (stats?: EvaluationStats) => { properties: ComponentCode["properties"] }
  /**
   * Multi-element components: every element of the rendered tree evaluated through its own and
   * its parent's rules, with custom properties inherited down the tree. Elements with a `part`
   * yield that part's canonical values.
   */
  elements: (tree: ElementSpec, state: CodeState) => Map<string, Evaluated | undefined>
  /** Memoized `elements`, equal to it for every input. */
  elementsEvaluator: (stats?: EvaluationStats) => { elements: ComponentCode["elements"] }
}

/** One rendered element: its tag, class list and attributes, and the canonical part it realizes. */
export interface ElementSpec {
  part?: string
  tag: string
  classes: readonly string[]
  attrs?: Readonly<Record<string, string>>
  children?: readonly ElementSpec[]
  /** Read border width and color from the element's ::after overlay (an inner border). */
  borderFrom?: "after"
  /** Inline custom properties (style={{ "--ratio": … }}), which override the element's rules. */
  style?: Readonly<Record<string, string>>
  /** Composition: the element matches :focus-visible (the focused control of a composed tree). */
  focused?: boolean
  /** Pseudo-elements read as parts (Input's ::placeholder and ::file-selector-button, Drawer's ::after handle bar), by part id. */
  pseudo?: Readonly<Partial<Record<"placeholder" | "file" | "before" | "after", string>>>
}

export interface CodeTools {
  cva: (base: string, opts: object) => (props: object) => string
  cn: (...c: string[]) => string
}

/**
 * The installed class utilities, as the website resolves them: cva, and the design system's cn
 * (apps/website/src/lib/cn.ts), built the same way from the generated theme names, so a token size or
 * width isn't dropped next to a color class.
 */
export function codeTools(repo: string): CodeTools {
  const require = createRequire(join(repo, "apps/website/package.json"))
  const names = JSON.parse(/THEME_NAMES = (\{[\s\S]*\}) as const/.exec(readFileSync(join(repo, "apps/website/src/lib/theme-names.ts"), "utf8"))![1]!) as Record<string, string[]>
  const width = (prefix: string) => [{ [prefix]: names["border-width"]! }]
  const { createCn } = require("cn/config") as { createCn: (c: object) => CodeTools["cn"] }
  const cn = createCn({
    extend: {
      theme: { spacing: names.spacing, radius: names.radius, text: names.text, leading: names.leading, "font-weight": names["font-weight"] },
      classGroups: {
        "border-w": width("border"), "border-w-x": width("border-x"), "border-w-y": width("border-y"), "border-w-t": width("border-t"),
        "border-w-b": width("border-b"), "border-w-s": width("border-s"), "border-w-e": width("border-e"),
        "ring-w": [{ ring: names["ring-width"] }],
        opacity: [{ opacity: names.opacity }],
      },
    },
  })
  return { cva: (require("class-variance-authority") as CodeTools).cva, cn }
}

/**
 * `options.media`: media queries evaluated as matching (a declared viewport assumption, such as
 * "media (width >= 48rem)"); rules under any other media query stay unsupported. `options.composition`:
 * the selectors of composed trees (cascade.ts matcherFor), for composition evidence only.
 * `options.before`: `::before` rules read for the parts an element spec maps them to (`pseudo.before`).
 * `options.relations` (with `composition`, Step 6f-5a): unnamed groups, peers and group or peer
 * pseudo-classes read from the tree (cascade.ts matcherFor); off, they stay unsupported.
 */
export async function componentCode(repo: string, classLists: readonly (readonly string[])[], readParts: PartReader = () => {}, options: { media?: readonly string[]; composition?: boolean; before?: boolean; relations?: boolean } = {}): Promise<ComponentCode> {
  const site = join(repo, "apps/website")
  const candidates = [...new Set(classLists.flat())].sort()
  const globalsCss = readFileSync(join(site, "src/app/globals.css"), "utf8")
  const compiled = await compileClasses(site, globalsCss, candidates)
  const cascade = createCascade(compiled, options)
  const root = customProperties(globalsCss, ":root")
  const dark = customProperties(globalsCss, ".dark")
  const designVars = new Set([...root.keys(), ...dark.keys()])
  const cache = new Map<string, Evaluated>()
  // CSS properties read below as canonical values (icon width through the part reader).
  const READ = new Set(["background-color", "color", "border-color", "border-width", "border-radius", "height", "min-height", "width", "padding-inline", "padding-inline-start", "padding-inline-end", "padding-left", "padding-right", "padding-block", "padding-top", "padding-bottom", "padding", "border-top-width", "border-block-width", "column-gap", "gap", "font-size", "line-height", "font-weight", "opacity", "translate", "text-decoration-line", "text-underline-offset", "pointer-events", "box-shadow", "--tw-ring-shadow", "--tw-ring-color", "animation"])
  const declared = new Map<string, Set<string>>()
  for (const rule of compiled.rules) {
    // Child rules (`*:` variants) are owned by the class inside `:is(.owner > *)`; ancestor attributes
    // (`:where([attr]) `) and parent contexts (`[attr] > `) precede the class.
    const cls = leadingClass(rule.selector.replace(/^:where\(\[[^\]]+\]\) /, "").replace(/^\[[^\]]+\] > /, "").replace(/^:is\((?:\[[^\]]+\] > )?(\.[^ ]+) > \*\)/, "$1"))?.cls
    if (!cls) continue
    const set = declared.get(cls) ?? new Set<string>()
    for (const [prop] of rule.declarations) set.add(prop)
    declared.set(cls, set)
  }
  const unrepresentedClasses = candidates.filter((c) => ![...(declared.get(c) ?? [])].some((p) => READ.has(p)))

  // Everything below the cascade: the code value of each canonical part and property.
  const base = (state: CodeState) => [...compiled.initials, ...compiled.theme, ...root, ...(state.dark ? dark : [])] as [string, string][]
  // The variable environment depends only on the color mode and the element's custom properties;
  // it is built once per distinct pair (read-only afterwards).
  const envs = new Map<string, Map<string, string>>()
  const evaluatorFor = (state: CodeState, custom: [string, string][]) => {
    const envKey = JSON.stringify([state.dark, custom])
    let vars = envs.get(envKey)
    if (!vars) envs.set(envKey, (vars = new Map<string, string>([...base(state), ...custom])))
    const ev: Evaluate = (raw) => {
      if (raw === undefined) return undefined
      const key = `${envKey}|${raw}`
      let r = cache.get(key)
      if (!r) {
        r = evaluate(raw, { vars, isDesignVar: (n) => designVars.has(n), rootFontSizePx: 16 })
        cache.set(key, r)
      }
      return r
    }
    return { vars, ev }
  }
  /** Canonical values of one element (`part`) from its winning declarations. */
  const readInto = (part: string, d: Map<string, string>, state: CodeState, vars: Map<string, string>, ev: Evaluate, set: (part: string, property: string, v: Evaluated | undefined) => void) => {
    // background-color is not inherited; when no rule sets it, its initial value (transparent) applies.
    set(part, "background-color", ev(d.get("background-color") ?? "transparent"))
    set(part, "foreground-color", ev(d.get("color")))
    // A canonical value that is one value over several sides or corners: their common winner when every
    // side resolves to the same declaration (a later or more specific per-side rule overrides the
    // shorthand there, found in Chromium, OI-014), otherwise the shorthand.
    const uniform = (sides: readonly string[], shorthand: string | undefined) => {
      const values = sides.map((s) => d.get(s))
      if (values.some((v) => v === undefined)) return shorthand
      if (values.every((v) => v === values[0])) return values[0]
      // Different declarations that resolve to one value (var(--a) and var(--b), both 0) are one value too, as in the browser.
      const resolved = values.map((v) => ev(v)?.value)
      return resolved[0] !== undefined && resolved.every((r) => JSON.stringify(r) === JSON.stringify(resolved[0])) ? values[0] : shorthand
    }
    const SIDES = ["top", "right", "bottom", "left"]
    set(part, "border-color", ev(uniform(SIDES.map((s) => `border-${s}-color`), d.get("border-color"))))
    set(part, "border-width", ev(uniform(SIDES.map((s) => `border-${s}-width`), d.get("border-width"))))
    // Block borders: border-t sets the top width; border-y the logical block widths (horizontal
    // writing mode: block-start is the top).
    // shortcut: a physical side wins over a logical one when both are declared (the cascade order between them is not kept), upgrade if a component declares both.
    const block = d.get("border-block-width")
    const top = d.get("border-top-width") ?? d.get("border-block-start-width") ?? block
    const bottom = d.get("border-bottom-width") ?? d.get("border-block-end-width") ?? block
    set(part, "border-block-start-width", ev(top ?? d.get("border-width")))
    set(part, "border-block-end-width", ev(bottom ?? d.get("border-width")))
    set(part, "radius", ev(uniform(["top-left", "top-right", "bottom-right", "bottom-left"].map((c) => `border-${c}-radius`), d.get("border-radius"))))
    set(part, "height", ev(d.get("height")))
    set(part, "min-height", ev(d.get("min-height")))
    set(part, "width", ev(d.get("width")))
    // Logical padding: padding-inline sets both sides, ps-/pe- one side each; physical padding depends
    // on direction. The cascade expands the shorthands (p-*, px-*) into every side and decides each
    // side against its physical counterpart by precedence (cascade.ts), as the browser does.
    const all = d.get("padding")
    const inline = d.get("padding-inline") ?? all
    const left = d.get("padding-left")
    const right = d.get("padding-right")
    const [startPhysical, endPhysical] = state.dir === "ltr" ? [left, right] : [right, left]
    // The cascade resolves each side against its physical counterpart per direction (cascade.ts inlineSides).
    set(part, "padding-inline-start", ev(d.get(`padding-inline-start@${state.dir}`) ?? startPhysical ?? d.get("padding-inline-start") ?? inline))
    set(part, "padding-inline-end", ev(d.get(`padding-inline-end@${state.dir}`) ?? endPhysical ?? d.get("padding-inline-end") ?? inline))
    set(part, "padding-block", ev(uniform(["padding-top", "padding-bottom"], d.get("padding-block") ?? all)))
    // Block sides: padding-block sets both; padding-top and padding-bottom override one side.
    set(part, "padding-block-start", ev(d.get("padding-top") ?? d.get("padding-block") ?? all))
    set(part, "padding-block-end", ev(d.get("padding-bottom") ?? d.get("padding-block") ?? all))
    // Inline gap between items: column-gap overrides the gap shorthand.
    set(part, "gap", ev(d.get("column-gap") ?? d.get("gap")))
    set(part, "font-size", ev(d.get("font-size")))
    set(part, "line-height", ev(d.get("line-height")))
    set(part, "font-weight", ev(d.get("font-weight")))
    set(part, "opacity", ev(d.get("opacity")))
    set(part, "translate-y", d.has("translate") ? ev("var(--tw-translate-y)") : undefined)
    set(part, "text-decoration", ev(d.get("text-decoration-line")))
    set(part, "text-underline-offset", ev(d.get("text-underline-offset")))
    set(part, "pointer-events", ev(d.get("pointer-events")))
    // Not a canonical style property (no token): read for representative ratio scenarios only.
    set(part, "aspect-ratio", ev(d.get("aspect-ratio")))
    // Per-corner radii and per-side border widths: not canonical (the canonical radius and border
    // width are one value); read for representative scenarios only (joined ToggleGroup items).
    for (const corner of ["top-left", "top-right", "bottom-right", "bottom-left"]) set(part, `radius-${corner}`, ev(d.get(`border-${corner}-radius`) ?? d.get("border-radius")))
    for (const side of ["top", "right", "bottom", "left"]) set(part, `border-${side}-width`, ev((side === "top" ? top : side === "bottom" ? bottom : d.get(`border-${side}-width`)) ?? d.get("border-width")))
    // Animation: the static configuration's keyframes name (animation: var(--animate-spin) is
    // "spin 1s linear infinite"). Whether it runs, and reduced motion, are runtime behavior.
    const animation = d.get("animation")
    const resolvedAnimation = animation?.startsWith("var(") ? vars.get(/^var\((--[a-z0-9-]+)/.exec(animation)?.[1] ?? "") : animation
    set(part, "animation-name", resolvedAnimation ? ev(resolvedAnimation.trim().split(/\s+/)[0]) : undefined)
    // Ring: Tailwind's --tw-ring-shadow is "<inset> 0 0 0 calc(<width> + <offset>) <color>".
    const shadow = d.has("box-shadow") ? vars.get("--tw-ring-shadow") : undefined
    // Any number of var() groups: a theme-backed width is calc(var(--x) + var(--tw-ring-offset-width)).
    const width = shadow ? /calc\(((?:[^()]|\([^()]*\))*)\)/.exec(shadow) : undefined
    set(part, "ring-width", width ? ev(`calc(${width[1]})`) : undefined)
    // A box shadow without a ring (shadow-xs alone) draws no ring: no ring colour either.
    set(part, "ring-color", width ? ev("var(--tw-ring-color, currentcolor)") : undefined)
  }
  const fromDeclarations = (state: CodeState, { declarations }: Computed, extra: string) => {
    const { vars, ev } = evaluatorFor(state, [...declarations.root].filter(([k]) => k.startsWith("--")))
    const out = new Map<string, Evaluated | undefined>()
    const set = (part: string, property: string, v: Evaluated | undefined) => out.set(`${part}|${property}`, v)
    readInto("part.root", declarations.root, state, vars, ev, set)
    readParts(declarations, state, ev, extra, set)
    return out
  }
  const properties = (classes: readonly string[], state: CodeState, extra = "") => fromDeclarations(state, cascade.compute(classes, state), extra)

  const evaluator = (stats?: EvaluationStats) => {
    // Equal class lists share one id, so the evaluation key carries the exact list cheaply.
    const lists = new Map<string, { list: number; candidates: number[] }>()
    // Adapters pass the same array for the same list: identity first, text only for a new array.
    const byArray = new WeakMap<readonly string[], { list: number; candidates: number[] }>()
    const evaluated = new Map<string, Map<string, Evaluated | undefined>>()
    return {
      properties(classes: readonly string[], state: CodeState, extra = "") {
        let c = byArray.get(classes)
        if (!c) {
          const text = JSON.stringify(classes)
          c = lists.get(text)
          if (!c) lists.set(text, (c = { list: lists.size, candidates: cascade.candidates(classes) }))
          byArray.set(classes, c)
        }
        const applicable = cascade.applicable(c.candidates, state)
        const key = `${c.list}|${applicable.join(",")}|${extra}|${state.dark}|${state.dir}|${state.iconStart}|${state.iconEnd}`
        if (stats) stats.requests++
        let out = evaluated.get(key)
        if (!out) {
          if (stats) stats.evaluations++
          out = fromDeclarations(state, cascade.fromApplicable(applicable), extra)
          evaluated.set(key, out)
        }
        return out
      },
    }
  }
  // Multi-element evaluation. Tailwind registers its --tw-* properties without inheritance; every
  // other custom property inherits from the parent element.
  const contextOf = (spec: ElementSpec, parent?: ElementContext): ElementContext => {
    const ctx: ElementContext = { tag: spec.tag, classes: new Set(spec.classes), attrs: new Map(Object.entries(spec.attrs ?? {})), ...(spec.focused ? { focused: true } : {}), parent, children: [] }
    ctx.children = (spec.children ?? []).map((c) => contextOf(c, ctx))
    return ctx
  }
  // Inherited CSS properties the readers use; an element that does not set one takes its parent's.
  const INHERITED = ["color", "font-size", "line-height", "font-weight"]
  const universalBorder = [...compiled.universal].filter(([k]) => k === "border-color")
  type Visit = (spec: ElementSpec, declarations: Map<string, string>, after: Map<string, string>, custom: [string, string][], parentIcon: Map<string, string>) => void
  /** One element after selector matching: its declarations (read through `visit`) and what its children inherit. Every input is an argument. */
  const elementStep = (spec: ElementSpec, applicable: number[], state: CodeState, inherited: [string, string][], inheritedDecl: Map<string, string>, parentIcon: Map<string, string>, visit: Visit) => {
    const computed = cascade.fromApplicable(applicable)
    const own = [...[...computed.declarations.root].filter(([k]) => k.startsWith("--")), ...Object.entries(spec.style ?? {})]
    const custom = [...new Map([...inherited, ...own])]
    // The base layer's universal rule (border-color) under everything the element sets or inherits.
    const declarations = new Map([...universalBorder, ...inheritedDecl, ...computed.declarations.root])
    // color: currentcolor (text-current) is the inherited color.
    if (/^currentcolor$/i.test(declarations.get("color") ?? "") && inheritedDecl.has("color")) declarations.set("color", inheritedDecl.get("color")!)
    visit(spec, declarations, computed.declarations.after, custom, parentIcon)
    // Pseudo-elements inherit the element's inherited properties under their own declarations.
    for (const [pseudo, part] of Object.entries(spec.pseudo ?? {}) as ["placeholder" | "file" | "before" | "after", string][]) {
      const own = computed.declarations[pseudo]
      const inheritedHere = INHERITED.flatMap((k) => (declarations.has(k) ? [[k, declarations.get(k)!] as [string, string]] : []))
      visit({ part, tag: pseudo, classes: [] }, new Map([...universalBorder, ...inheritedHere, ...own]), new Map(), custom, new Map())
    }
    const passDown = custom.filter(([k]) => !k.startsWith("--tw-"))
    const passDecl = new Map(INHERITED.flatMap((k) => (declarations.has(k) ? [[k, declarations.get(k)!] as [string, string]] : [])))
    // The parent's svg-child rules ([&>svg]:…) are read as the declarations of its svg children.
    return { passDown, passDecl, icon: computed.declarations.icon }
  }
  const walk = (spec: ElementSpec, ctx: ElementContext, state: CodeState, inherited: [string, string][], inheritedDecl: Map<string, string>, parentIcon: Map<string, string>, applicableOf: (ctx: ElementContext, s: CodeState) => number[], visit: (spec: ElementSpec, declarations: Map<string, string>, after: Map<string, string>, custom: [string, string][], parentIcon: Map<string, string>) => void) => {
    const next = elementStep(spec, applicableOf(ctx, { ...state, element: ctx }), state, inherited, inheritedDecl, parentIcon, visit)
    ;(spec.children ?? []).forEach((c, i) => walk(c, ctx.children[i]!, state, next.passDown, next.passDecl, next.icon, applicableOf, visit))
  }
  const elements = (tree: ElementSpec, state: CodeState) => readTreeKeyed(tree, state, (ctx, s) => cascade.applicable(cascade.candidatesFor(ctx), s))()
  const ancestorClasses = (e: ElementContext): string => (e.parent ? `${[...e.parent.classes].join(" ")}/${ancestorClasses(e.parent)}` : "")
  const elementsEvaluator = (stats?: EvaluationStats) => {
    // Candidates depend only on an element's and its parent's class lists.
    const candidateCache = new Map<string, number[]>()
    const evaluated = new Map<string, Map<string, Evaluated | undefined>>()
    // Post-selector element memo (OI-020, ADR S6-82): an element's values and what its children
    // inherit are a function of its own and every ancestor's applicable rules and inline styles, its
    // reading attributes (part, tag, pseudo-elements, borderFrom), the color mode and the direction,
    // within this evaluator's compiled stylesheet. The key carries all of them (the ancestor chain as
    // a prefix); the memo lives as long as this evaluator. Selector matching still runs for every
    // element of every request.
    type Entry = { writes: readonly (readonly [string, Evaluated | undefined])[]; passDown: [string, string][]; passDecl: Map<string, string>; icon: Map<string, string> }
    const elementMemo = new Map<string, Entry>()
    const memoTree = (tree: ElementSpec, state: CodeState, ctx: ElementContext, collected: Map<ElementContext, number[]>) => {
      const out = new Map<string, Evaluated | undefined>()
      const step = (spec: ElementSpec, c: ElementContext, chain: string, inherited: [string, string][], inheritedDecl: Map<string, string>, parentIcon: Map<string, string>) => {
        const own = `${chain}>${collected.get(c)!.join(",")}|${JSON.stringify(elementReading(spec))}`
        const key = `${state.dark}|${state.dir}|${own}`
        if (stats) stats.elementRequests = (stats.elementRequests ?? 0) + 1
        let e = elementMemo.get(key)
        if (!e) {
          if (stats) stats.elementEvaluations = (stats.elementEvaluations ?? 0) + 1
          const writes: (readonly [string, Evaluated | undefined])[] = []
          const next = elementStep(spec, collected.get(c)!, state, inherited, inheritedDecl, parentIcon, reader(state, (part, property, v) => writes.push(Object.freeze([`${part}|${property}`, v] as const))))
          e = Object.freeze({ writes: Object.freeze(writes), ...next })
          elementMemo.set(key, e)
        }
        // Replayed in walk order: a later element that realizes the same part overwrites, as in walk.
        for (const [k, v] of e.writes) out.set(k, v)
        ;(spec.children ?? []).forEach((child, i) => step(child, c.children[i]!, own, e!.passDown, e!.passDecl, e!.icon))
      }
      step(tree, ctx, "", [], new Map(), new Map())
      return out
    }
    return {
      elements(tree: ElementSpec, state: CodeState) {
        const keys: string[] = []
        const applicableOf = (ctx: ElementContext, s: CodeState) => {
          // With descendant (`**:`) rules, every ancestor's classes decide the candidates.
          const k = `${[...ctx.classes].join(" ")}|${[...(ctx.parent?.classes ?? [])].join(" ")}${cascade.descendantRules ? `|${ancestorClasses(ctx)}` : ""}`
          let c = candidateCache.get(k)
          if (!c) candidateCache.set(k, (c = cascade.candidatesFor(ctx)))
          const a = cascade.applicable(c, s)
          keys.push(a.join(","))
          return a
        }
        // The key needs every element's applicable rules, so they are computed first.
        const probe = readTreeKeyed(tree, state, applicableOf)
        const key = `${keys.join("|")}|${JSON.stringify(specShape(tree))}|${state.dark}|${state.dir}`
        if (stats) stats.requests++
        let out = evaluated.get(key)
        if (!out) {
          if (stats) stats.evaluations++
          out = memoTree(tree, state, probe.ctx, probe.collected)
          evaluated.set(key, out)
        }
        return out
      },
    }
  }
  // Applicable rules are collected eagerly; reading values happens only on a cache miss.
  const readTreeKeyed = (tree: ElementSpec, state: CodeState, applicableOf: (ctx: ElementContext, s: CodeState) => number[]) => {
    const ctx = contextOf(tree)
    const collected = new Map<ElementContext, number[]>()
    const collect = (c: ElementContext) => {
      collected.set(c, applicableOf(c, { ...state, element: c }))
      c.children.forEach(collect)
    }
    collect(ctx)
    const read = () => {
      const out = new Map<string, Evaluated | undefined>()
      const set = (part: string, property: string, v: Evaluated | undefined) => out.set(`${part}|${property}`, v)
      walk(tree, ctx, state, [], new Map(), new Map(), (c) => collected.get(c)!, reader(state, set))
      return out
    }
    return Object.assign(read, { ctx, collected })
  }
  /** Reads a part element's canonical values from its declarations (the visit of every walk). */
  const reader = (state: CodeState, set: (part: string, property: string, v: Evaluated | undefined) => void): Visit => (spec, declarations, after, custom, parentIcon) => {
        if (!spec.part) return
        const { vars, ev } = evaluatorFor(state, custom)
        readInto(spec.part, declarations, state, vars, ev, set)
        // A hidden svg (display: none) has no rendered size.
        if (spec.tag === "svg") set(spec.part, "icon-size", parentIcon.get("display") === "none" ? undefined : ev(declarations.get("width") ?? parentIcon.get("width")))
        if (spec.borderFrom === "after") {
          set(spec.part, "border-width", ev(after.get("border-width")))
          set(spec.part, "border-color", ev(after.get("border-color")))
        }
  }
  /** Every ElementSpec field the step after selector matching reads (classes, attributes and focus act through matching). */
  const elementReading = (s: ElementSpec) => [s.part ?? "", s.tag, s.style ?? {}, s.pseudo ?? {}, s.borderFrom ?? ""]
  // The tree-level key's shape: every reading input of every element (the tag included: an svg's
  // icon-size reading depends on it; it was missing before OI-020 and could share an entry between
  // trees that differ only in a tag).
  const specShape = (s: ElementSpec): unknown => [s.part ?? "", s.tag, s.borderFrom ?? "", s.style ?? {}, s.pseudo ?? {}, ...(s.focused ? [1] : []), (s.children ?? []).map(specShape)]
  return { viewportMedia: options.media ?? [], composition: !!options.composition, candidates, unsupportedSelectors: cascade.unsupported, unrepresentedClasses, properties, evaluator, elements, elementsEvaluator }
}
