// A minimal, explicit cascade over compiled Tailwind utilities for one element state. It
// understands exactly the selector forms the components' classes generate and reports any other
// form as unsupported instead of guessing. Static evidence, not browser rendering.

import type { CompiledCss, CssRule } from "./tailwind.ts"

export interface CodeState {
  dark: boolean
  dir: "ltr" | "rtl"
  hover: boolean
  focusVisible: boolean
  pressed: boolean
  disabled: boolean
  invalid: boolean
  expanded: boolean
  hasPopup: boolean
  iconStart: boolean
  iconEnd: boolean
  buttonGroup: boolean
  /** Base UI orientation data attribute (Separator). */
  horizontal?: boolean
  vertical?: boolean
  /** An ancestor `.group` with data-disabled="true" (Label). */
  groupDisabled?: boolean
  /** A preceding sibling `.peer` that is :disabled (Label). */
  peerDisabled?: boolean
  /** The element is an anchor (render prop; Badge `[a]:` variants). */
  anchor?: boolean
  /** An ancestor is tooltip content (data-slot="tooltip-content"; Kbd `in-data-[slot=tooltip-content]:`). */
  inTooltip?: boolean
  /** The element under evaluation in a multi-element component (code/elements.ts); absent for single-element components. */
  element?: ElementContext
}

/** One rendered element of a multi-element component: what structural selectors test. */
export interface ElementContext {
  tag: string
  classes: ReadonlySet<string>
  attrs: ReadonlyMap<string, string>
  /** Composition: this element matches :focus-visible (the focused control of a composed tree). */
  focused?: boolean
  parent?: ElementContext
  children: ElementContext[]
}

export type Target = "root" | "icon" | "before" | "after" | "placeholder" | "file"

interface Matcher {
  cls: string
  /** Whose class list the rule belongs to: the element itself, its parent (`*:` child rules) or any ancestor (`**:` descendant rules, composition). */
  owner: "self" | "parent" | "ancestor"
  target: Target
  specificity: [number, number, number]
  test: (s: CodeState) => boolean
}

const descendants = (e: ElementContext): ElementContext[] => e.children.flatMap((c) => [c, ...descendants(c)])
const ancestors = (e: ElementContext): ElementContext[] => (e.parent ? [e.parent, ...ancestors(e.parent)] : [])
/**
 * An attribute test on one element: `[name]`, `[name="v"]`, or `[name]:not([name="false"])` (the
 * site's data-* variants: present and not "false").
 */
function attributeCondition(cond: string): ((e: ElementContext) => boolean) | undefined {
  const m = /^\[((?:data|aria)-[a-z-]+)(?:="([^"]*)")?\](?::not\(\[\1="false"\]\))?$/.exec(cond)
  if (!m) return undefined
  const [, name, value] = m
  const negated = cond.includes(":not(")
  return (e) => (value !== undefined ? e.attrs.get(name!) === value : e.attrs.has(name!) && (!negated || e.attrs.get(name!) !== "false"))
}

/** A structural condition on one element: `[data-a="v"]`, `:has([data-a="v"])`, `:has( > tag)`. */
function elementCondition(cond: string): ((e: ElementContext) => boolean) | undefined {
  let m = /^\[data-([a-z-]+)="([^"]*)"\]$/.exec(cond)
  if (m) return (e) => e.attrs.get(`data-${m![1]}`) === m![2]
  m = /^:has\(\[data-([a-z-]+)="([^"]*)"\]\)$/.exec(cond)
  if (m) return (e) => descendants(e).some((d) => d.attrs.get(`data-${m![1]}`) === m![2])
  m = /^:has\( > (svg|img)(:first-child)?\)$/.exec(cond)
  if (m) return (e) => (m![2] ? e.children.slice(0, 1) : e.children).some((c) => c.tag === m![1])
  return undefined
}

/**
 * Structural fragments of multi-element components, as [pattern, classes weight, elements
 * weight, predicate factory]. They need the element context; without one they never hold.
 */
const STRUCTURAL: [RegExp, number, number, (m: RegExpExecArray) => ((e: ElementContext) => boolean) | undefined][] = [
  // group-*/name: an ancestor with class group/name satisfying the condition.
  [/:is\(:where\(\.group\\\/([a-z-]+)\)(\[[^\]]+\]|:where\(\[[^\]]+\]\)|:has\((?:[^()]|\([^()]*\))*\)) \*\)/, 1, 0, (m) => {
    // A :where() condition adds no specificity; the group's class keeps its own.
    const cond = elementCondition(m[2]!.startsWith(":where(") ? m[2]!.slice(7, -1) : m[2]!)
    return cond && ((e) => ancestors(e).some((a) => a.classes.has(`group/${m[1]}`) && cond(a)))
  }],
  [/:has\(\[data-[a-z-]+="[^"]*"\]\)/, 1, 0, (m) => elementCondition(m[0])],
  [/:has\( > (?:svg|img)(?::first-child)?\)/, 0, 1, (m) => elementCondition(m[0])],
  [/:is\((svg|img)(:not\(\[class\*='size-'\]\))?(:first-child|:last-child)?\)/, 0, 1, (m) => (e) =>
    e.tag === m[1] && (!m[2] || ![...e.classes].some((c) => c.startsWith("size-"))) && (!m[3] || (m[3] === ":first-child" ? e.parent?.children[0] === e : e.parent?.children.at(-1) === e))],
  [/:is\(\.([a-z0-9-]+)\)/, 1, 0, (m) => (e) => e.classes.has(m[1]!)],
  // Negated attribute alternatives: :not(:where(A), :where(B)) (no specificity from :where).
  [/:not\(:where\(([^()]*(?:\([^()]*\))?)\)(?:, :where\(([^()]*(?:\([^()]*\))?)\))*\)/, 0, 0, (m) => {
    const alternatives = [...m[0].slice(5, -1).matchAll(/:where\(([^()]*(?:\([^()]*\))?)\)/g)].map((x) => attributeCondition(x[1]!))
    return alternatives.every(Boolean) ? (e) => !alternatives.some((t) => t!(e)) : undefined
  }],
  // Attribute tests inside :where() (Base UI data-* and aria-* state attributes).
  [/:where\((\[(?:data|aria)-[a-z-]+(?:="[^"]*")?\](?::not\(\[(?:data|aria)-[a-z-]+="false"\]\))?)\)/, 0, 0, (m) => attributeCondition(m[1]!)],
  [/\[data-[a-z-]+="[^"]*"\]/, 1, 0, (m) => elementCondition(m[0])],
  // aria-* attributes other than the condition flags (aria-checked on Base UI controls).
  [/\[aria-[a-z-]+="[^"]*"\]/, 1, 0, (m) => attributeCondition(m[0])],
  // Position among siblings (ToggleGroupItem first: and last:).
  [/:first-child/, 1, 0, () => (e) => e.parent?.children[0] === e],
  [/:last-child/, 1, 0, () => (e) => e.parent?.children.at(-1) === e],
]

/** Index just past the parenthesis matching the one at `open`. */
function closing(s: string, open: number): number {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") depth++
    else if (s[i] === ")" && --depth === 0) return i + 1
  }
  return -1
}

const FORM_CONTROLS = new Set(["input", "select", "textarea", "button", "fieldset", "option", "optgroup"])
/** :disabled on a form control: the native disabled attribute (a disabled fieldset ancestor is not modeled). */
const nativelyDisabled = (e: ElementContext) => FORM_CONTROLS.has(e.tag) && e.attrs.has("disabled")
const earlierSiblings = (e: ElementContext) => (e.parent ? e.parent.children.slice(0, e.parent.children.indexOf(e)) : [])
const laterSiblings = (e: ElementContext) => (e.parent ? e.parent.children.slice(e.parent.children.indexOf(e) + 1) : [])

/**
 * Composition (opt-in): one compound selector on one element of a composed tree, with its
 * specificity, or undefined for any form not listed. Forms: `[data-a]`, `[data-a=v]` and
 * `[data-a="v"]`, `[aria-a=v]`, `[cmdk-a]` (Step 6e-6), a tag, `:disabled`, `:focus-visible`, `:focus` (Step 6e-3: the
 * element holds focus, as a menu's highlighted item does), `:not([data-a="v"])`, `:not(:has( ~ X))`,
 * `X ~ Y` (an earlier sibling), `:where(…)` (no specificity) and `:is(…)`.
 */
function compoundTest(sel: string): { test: (e: ElementContext) => boolean; spec: [number, number] } | undefined {
  sel = sel.trim()
  const sibling = /^(\[[^\]]+\]) ~ (\[[^\]]+\])$/.exec(sel)
  if (sibling) {
    const [a, b] = [compoundTest(sibling[1]!), compoundTest(sibling[2]!)]
    return a && b ? { test: (e) => b.test(e) && earlierSiblings(e).some(a.test), spec: [a.spec[0] + b.spec[0], a.spec[1] + b.spec[1]] } : undefined
  }
  const tests: ((e: ElementContext) => boolean)[] = []
  let classes = 0
  let elements = 0
  let rest = sel
  const tag = /^[a-z]+/.exec(rest)
  if (tag) {
    tests.push((e) => e.tag === tag[0])
    elements++
    rest = rest.slice(tag[0].length)
  }
  while (rest) {
    let m: RegExpExecArray | null
    // cmdk marks its parts with cmdk-* attributes (Step 6e-6: Command's group heading).
    if ((m = /^\[((?:data|aria|cmdk)-[a-z-]+|popover)(?:="?([^"\]]*)"?)?\]/.exec(rest))) {
      const [, name, value] = m
      tests.push((e) => (value === undefined ? e.attrs.has(name!) : e.attrs.get(name!) === value))
      classes++
    } else if ((m = /^:disabled/.exec(rest))) {
      tests.push(nativelyDisabled)
      classes++
    } else if ((m = /^:focus-visible/.exec(rest))) {
      tests.push((e) => !!e.focused)
      classes++
    } else if ((m = /^:focus(?![-\w])/.exec(rest))) {
      // The focused element of a composed tree; :focus-visible implies :focus.
      tests.push((e) => !!e.focused)
      classes++
    } else if ((m = /^:(first|last)-child/.exec(rest))) {
      const first = m[1] === "first"
      tests.push((e) => (first ? e.parent?.children[0] === e : e.parent?.children.at(-1) === e))
      classes++
    } else if (rest.startsWith(":not(:has( ~ ")) {
      const end = closing(rest, 4)
      const inner = compoundTest(rest.slice(13, end - 2))
      if (!inner) return undefined
      tests.push((e) => !laterSiblings(e).some(inner.test))
      classes += inner.spec[0]
      elements += inner.spec[1]
      m = [rest.slice(0, end)] as unknown as RegExpExecArray
    } else if (rest.startsWith(":where(") || rest.startsWith(":is(")) {
      const open = rest.indexOf("(")
      const end = closing(rest, open)
      const alternatives = selectorAlternatives(rest.slice(open + 1, end - 1)).map(compoundTest)
      if (!alternatives.length || !alternatives.every(Boolean)) return undefined
      tests.push((e) => alternatives.some((t) => t!.test(e)))
      if (rest.startsWith(":is(")) {
        const max = alternatives.map((t) => t!.spec).sort((x, y) => x[0] - y[0] || x[1] - y[1]).at(-1)!
        classes += max[0]
        elements += max[1]
      }
      m = [rest.slice(0, end)] as unknown as RegExpExecArray
    } else if ((m = /^:not\(\[((?:data|aria)-[a-z-]+)="false"\]\)/.exec(rest))) {
      const name = m[1]!
      tests.push((e) => e.attrs.get(name) !== "false")
      classes++
    } else if ((m = /^:not\((\[(?:data|aria)-[a-z-]+(?:="?[^"\]]*"?)?\])\)/.exec(rest))) {
      const inner = compoundTest(m[1]!)!
      tests.push((e) => !inner.test(e))
      classes++
    } else return undefined
    rest = rest.slice(m[0].length)
  }
  return { test: (e) => tests.every((t) => t(e)), spec: [classes, elements] }
}

/** The first `:not(:has(…))` that is not a sibling form, or -1. */
function negatedHas(rest: string): number {
  for (let at = rest.indexOf(":not(:has("); at >= 0; at = rest.indexOf(":not(:has(", at + 1)) if (!rest.startsWith(":not(:has( ~ ", at)) return at
  return -1
}

/** A descendant chain `A B C` (each a compound selector) below an element, with its specificity. */
function descendantChain(arg: string): { test: (e: ElementContext) => boolean; spec: [number, number] } | undefined {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i <= arg.length; i++) {
    const c = arg[i]
    if (c === "[" || c === "(") depth++
    else if (c === "]" || c === ")") depth--
    else if ((c === " " || i === arg.length) && depth === 0) {
      if (arg.slice(from, i).trim()) parts.push(arg.slice(from, i))
      from = i + 1
    }
  }
  const tests = parts.map(compoundTest)
  if (!tests.length || !tests.every(Boolean)) return undefined
  const below = (e: ElementContext, i: number): boolean => descendants(e).some((d) => tests[i]!.test(d) && (i === tests.length - 1 || below(d, i + 1)))
  return { test: (e) => below(e, 0), spec: tests.reduce<[number, number]>((s, t) => [s[0] + t!.spec[0], s[1] + t!.spec[1]], [0, 0]) }
}

/** Composition: a `:has(…)` argument (relative `> X` children, otherwise descendants), or undefined. */
function hasTest(arg: string): { test: (e: ElementContext) => boolean; spec: [number, number] } | undefined {
  const child = arg.startsWith(" > ")
  const alternatives = selectorAlternatives(child ? arg.slice(3) : arg).map(compoundTest)
  if (!alternatives.length || !alternatives.every(Boolean)) return undefined
  const max = alternatives.map((t) => t!.spec).sort((x, y) => x[0] - y[0] || x[1] - y[1]).at(-1)!
  const among = (e: ElementContext) => (child ? e.children : descendants(e))
  return { test: (e) => among(e).some((d) => alternatives.some((t) => t!.test(d))), spec: max }
}

/**
 * Composition fragments (opt-in, evaluated before the flag conditions): named groups whose
 * condition is `:has(…)` with nested functions, and `:has(…)` forms the structural fragments do
 * not read. Returns the remaining selector, or undefined when a fragment is not understood.
 */
function compositionFragments(rest: string, push: (test: (e: ElementContext) => boolean, spec: [number, number]) => void, relations = false): string | undefined {
  // Negated position (not-first:, not-last:), read before the structural :first-child and :last-child.
  for (const [fragment, test] of [[":not(:first-child)", (e: ElementContext) => e.parent?.children[0] !== e], [":not(:last-child)", (e: ElementContext) => e.parent?.children.at(-1) !== e]] as const) {
    while (rest.includes(fragment)) {
      push(test, [1, 0])
      rest = rest.replace(fragment, "")
    }
  }
  // A numeric position (Calendar's :nth-child(2) beside the week number column).
  for (let m = /:nth-child\((\d+)\)/.exec(rest); m; m = /:nth-child\((\d+)\)/.exec(rest)) {
    const n = Number(m[1])
    push((e) => e.parent?.children.indexOf(e) === n - 1, [1, 0])
    rest = rest.replace(m[0], "")
  }
  // Negated descendant chains, `:not(:has(A B))`: no A below holds a B (Input Group leaves its states to a
  // nested popover's own, shadcn/ui c666d3c). Sibling forms (`:not(:has( ~ X))`) stay for the compound reader.
  for (let at = negatedHas(rest); at >= 0; at = negatedHas(rest)) {
    const end = closing(rest, at + 4)
    const chain = descendantChain(rest.slice(at + 10, end - 2))
    if (!chain) return undefined
    push((e) => !chain.test(e), chain.spec)
    rest = rest.slice(0, at) + rest.slice(end)
  }
  // Attribute tests inside :where() on the element itself, read from the tree (orientation of a
  // composed child differs from its group's).
  for (let at = topLevel(rest, ":where(["); at >= 0; at = topLevel(rest, ":where([")) {
    const end = closing(rest, at + 6)
    const t = compoundTest(rest.slice(at, end))
    if (!t) return undefined
    push(t.test, t.spec)
    rest = rest.slice(0, at) + rest.slice(end)
  }
  for (;;) {
    const group = relationFragment(rest, relations)
    const has = rest.indexOf(":has(")
    if (group < 0 && has < 0) return rest
    if (group >= 0 && (has < 0 || group < has)) {
      const end = closing(rest, group + 3)
      const inner = rest.slice(group + 4, end - 1)
      // A custom variant with alternatives (`group-data-checked/x:`, `peer-data-active/x:`; DSC-156
      // option A) compiles to an :is() list of group or peer compounds before the combinator: any one holds.
      if (inner.startsWith(":is(")) {
        const list = closing(inner, 3)
        const combinator = inner.slice(list)
        const alternatives = selectorAlternatives(inner.slice(4, list - 1)).map((a) => /^:where\(\.(group|peer)(?:\\\/([a-z-]+))?\)(.*)$/.exec(a.trim()))
        if (![" *", " ~ *"].includes(combinator) || !alternatives.length || alternatives.some((m) => !m || (m[1] === "group") !== (combinator === " *"))) return undefined
        // Pseudo-classes in an alternative stay unsupported; without the relations opt-in only named groups are read, as for a single condition.
        if (alternatives.some((m) => /:hover|:focus/.test(m![3]!))) return undefined
        const reads = alternatives.map((m) => ({ holder: m![2] ? `${m![1]}/${m![2]}` : m![1]!, kind: m![1]!, cond: compoundTest(m![3]!) }))
        if (reads.some((r) => !r.cond || (!relations && (r.kind === "peer" || r.holder === "group")))) return undefined
        const holds = (a: ElementContext) => reads.some((r) => a.classes.has(r.holder) && r.cond!.test(a))
        // :is() takes its most specific argument's specificity; the group or peer class inside :where() adds none.
        const spec = reads.map((r) => r.cond!.spec).sort((x, y) => x[0] - y[0] || x[1] - y[1]).at(-1)!
        push(combinator === " *" ? (e) => ancestors(e).some(holds) : (e) => earlierSiblings(e).some(holds), spec)
        rest = rest.slice(0, group) + rest.slice(end)
        continue
      }
      // Groups (`group-*:`, an ancestor) and peers (`peer-*:`, an earlier sibling, Step 6f-5a), named
      // (`group/name`) or not.
      const m = /^:where\(\.(group|peer)(?:\\\/([a-z-]+))?\)(.*?) (\*|~ \*)$/.exec(inner)
      if (!m || (m[1] === "group") !== (m[4] === "*")) return undefined
      // Without the relations opt-in, only named groups with an attribute or :has() condition are read
      // (the readings before Step 6f-5a); every other form stays unsupported.
      if (!relations && (m[1] === "peer" || !m[2] || /:hover|:focus-within/.test(m[3]!))) return undefined
      const holder = m[2] ? `${m[1]}/${m[2]}` : m[1]!
      let condition = m[3]!
      // :hover on the group or peer stays document-wide, as the element's own :hover is (Step
      // 6f-5a): it is moved to the flag conditions, which add its specificity.
      let hovers = 0
      while (condition.includes(":hover")) {
        condition = condition.replace(":hover", "")
        hovers++
      }
      // :focus-within on the group or peer: it holds the focused element of the tree (Step 6f-5a).
      const within = condition.includes(":focus-within")
      condition = condition.replace(":focus-within", "")
      const cond = condition.startsWith(":has(") && closing(condition, 4) === condition.length ? hasTest(condition.slice(5, -1)) : compoundTest(condition)
      if (!cond || condition.includes(":focus-within")) return undefined
      const holds = (a: ElementContext) => a.classes.has(holder) && cond.test(a) && (!within || !!a.focused || descendants(a).some((d) => !!d.focused))
      // :is() takes its argument's specificity; the group or peer class inside :where() adds none.
      push(m[1] === "group" ? (e) => ancestors(e).some(holds) : (e) => earlierSiblings(e).some(holds), [cond.spec[0] + (within ? 1 : 0), cond.spec[1]])
      rest = rest.slice(0, group) + rest.slice(end) + ":hover".repeat(hovers)
    } else {
      const end = closing(rest, has + 4)
      const arg = rest.slice(has + 5, end - 1)
      // Forms the flag conditions and structural fragments already read stay for them.
      if (/^\[data-icon="[^"]*"\]$|^\[data-[a-z-]+="[^"]*"\]$|^ > (?:svg|img)(?::first-child)?$/.test(arg)) return compositionRest(rest, end, push)
      const t = hasTest(arg)
      if (!t) return undefined
      push(t.test, t.spec)
      rest = rest.slice(0, has) + rest.slice(end)
    }
  }
}

/**
 * The next group or peer fragment of a composed tree's selector (`:is(:where(.group…` or
 * `:is(:where(.peer…`), or -1; without the relations opt-in, only named groups (`.group\/…`). The
 * two forms the flag conditions read stay for them, unchanged: `group[data-disabled="true"]` (Label)
 * and `peer:disabled`.
 */
function relationFragment(rest: string, relations: boolean): number {
  const FLAGS = [':is(:where(.group)[data-disabled="true"] *)', ":is(:where(.peer):disabled ~ *)"]
  // Each also as an alternative list, `:is(:is(:where(.group…), …) *)` (DSC-156): its outer :is( comes first.
  const starts = (relations ? [":is(:where(.group", ":is(:where(.peer"] : [":is(:where(.group\\/"]).flatMap((s) => [s, `:is(${s}`])
  for (let from = 0; ; ) {
    const at = starts.map((t) => rest.indexOf(t, from)).filter((i) => i >= 0).sort((a, b) => a - b)[0]
    if (at === undefined) return -1
    const end = closing(rest, at + 3)
    if (!FLAGS.includes(rest.slice(at, end))) return at
    from = end
  }
}

/** Skips one `:has(…)` left for the structural fragments and continues after it. */
function compositionRest(rest: string, end: number, push: (test: (e: ElementContext) => boolean, spec: [number, number]) => void): string | undefined {
  const tail = compositionFragments(rest.slice(end), push)
  return tail === undefined ? undefined : rest.slice(0, end) + tail
}

const CONDITIONS: [string, number, number, (s: CodeState) => boolean][] = [
  // [selector fragment, classes weight, elements weight, predicate]
  // Compound fragments first, so that their inner pseudo-classes are not read on their own.
  // :where() adds no specificity; :is() takes its argument's.
  [':where([data-orientation="horizontal"])', 0, 0, (s) => !!s.horizontal],
  [':where([data-orientation="vertical"])', 0, 0, (s) => !!s.vertical],
  [':is(:where(.group)[data-disabled="true"] *)', 1, 0, (s) => !!s.groupDisabled],
  [":is(:where(.peer):disabled ~ *)", 1, 0, (s) => !!s.peerDisabled],
  [":is(a)", 0, 1, (s) => !!s.anchor],
  [":hover", 1, 0, (s) => s.hover],
  [":focus-visible", 1, 0, (s) => s.focusVisible],
  [":active", 1, 0, (s) => s.pressed],
  [":not([aria-haspopup])", 1, 0, (s) => !s.hasPopup],
  [":disabled", 1, 0, (s) => s.disabled],
  ['[aria-invalid="true"]', 1, 0, (s) => s.invalid],
  ['[aria-expanded="true"]', 1, 0, (s) => s.expanded],
  [":is(.dark *)", 1, 0, (s) => s.dark],
  [':has([data-icon="inline-end"])', 1, 0, (s) => s.iconEnd],
  [':has([data-icon="inline-start"])', 1, 0, (s) => s.iconStart],
]

/** Composition: the element-level reading of state conditions. */
const ELEMENT_LOCAL: Record<string, (e: ElementContext) => boolean> = {
  ":focus-visible": (e) => !!e.focused,
  ":disabled": nativelyDisabled,
  '[aria-invalid="true"]': (e) => e.attrs.get("aria-invalid") === "true",
  '[aria-expanded="true"]': (e) => e.attrs.get("aria-expanded") === "true",
  ":not([aria-haspopup])": (e) => !e.attrs.has("aria-haspopup"),
  ':has([data-icon="inline-end"])': (e) => descendants(e).some((d) => d.attrs.get("data-icon") === "inline-end"),
  ':has([data-icon="inline-start"])': (e) => descendants(e).some((d) => d.attrs.get("data-icon") === "inline-start"),
}

/** Ancestor slot markers the cascade understands, by data-slot value. */
const ANCESTOR_SLOTS: Record<string, (s: CodeState) => boolean> = {
  "button-group": (s) => s.buttonGroup,
  "tooltip-content": (s) => !!s.inTooltip,
}

/** Reads the escaped leading class of a selector, e.g. `.hover\:bg-primary\/80:hover` → `hover:bg-primary/80`. */
export function leadingClass(selector: string): { cls: string; rest: string } | undefined {
  if (!selector.startsWith(".")) return undefined
  let i = 1
  let cls = ""
  while (i < selector.length) {
    const c = selector[i]!
    if (c === "\\") {
      cls += selector[i + 1]
      i += 2
    } else if (/[:\[\s.]/.test(c)) break
    else {
      cls += c
      i++
    }
  }
  return { cls, rest: selector.slice(i) }
}

/** One attribute compound, `[data-a]` or `[data-a=v]` (quoted or not), as Tailwind writes it in a variant's context. */
const ATTRIBUTE = String.raw`\[(?:data|aria)-[a-z-]+(?:="?[^"\]]*"?)?\]`
const PARENT_CONTEXT = new RegExp(`^(${ATTRIBUTE}) > (?=\\.)`)
const OWNER_PARENT_CONTEXT = new RegExp(`^:is\\((${ATTRIBUTE}) > (?=\\.)`)

/**
 * `media`: media queries evaluated as matching (a declared viewport assumption); any other is unsupported.
 * `composition`: also read the selectors of composed trees (compositionFragments, child targets
 * `.owner > X`, attribute-presence compounds, ancestor attributes and parent contexts from the
 * tree). Off, every one of them stays unsupported, so standalone reports are unchanged.
 * `before`: read `::before` rules as the declarations of a `before` target (opt-in, Step 6f-2), so
 * reports that list them as unsupported are unchanged.
 * `relations` (with `composition`; opt-in, Step 6f-5a): also read unnamed groups and peers, named or
 * not, with an attribute condition, and a group's or peer's `:hover` (document-wide) and
 * `:focus-within` (from the tree). Off, those forms stay unsupported, so earlier reports are unchanged.
 */
export function matcherFor(rule: CssRule, media: readonly string[] = [], composition = false, before = false, relations = false): Matcher | { unsupported: string } {
  let selector = rule.selector
  // Composition, parent context (`[[data-slot=x]>&]:`, Step 6f-2): `[attr] > .cls…` holds when the
  // element's parent carries the attribute; `:is([attr] > .owner > *)…`, the owner's children while
  // the owner's parent does. The attribute compound adds its specificity.
  const context = composition ? PARENT_CONTEXT.exec(selector) ?? OWNER_PARENT_CONTEXT.exec(selector) : null
  if (context) {
    const childRule = context[0].startsWith(":is(")
    const innerSelector = `${childRule ? ":is(" : ""}${selector.slice(context[0].length)}`
    const inner = matcherFor({ ...rule, selector: innerSelector }, media, composition, before, relations)
    const cond = compoundTest(context[1]!)
    // Reported with the whole selector, keeping an unsupported at-rule's prelude.
    if ("unsupported" in inner) return { unsupported: inner.unsupported.endsWith(innerSelector) ? `${inner.unsupported.slice(0, -innerSelector.length)}${rule.selector}` : rule.selector }
    if (!cond || inner.owner !== (childRule ? "parent" : "self")) return { unsupported: rule.selector }
    const holder = (e: ElementContext) => (childRule ? e.parent?.parent : e.parent)
    return { ...inner, specificity: [0, inner.specificity[1] + cond.spec[0], inner.specificity[2] + cond.spec[1]], test: (s) => !!s.element && !!holder(s.element) && cond.test(holder(s.element)!) && inner.test(s) }
  }
  // Ancestor attributes (`in-data-*:`): :where() adds no specificity. Standalone, only the slot
  // markers with a state flag; in a composed tree, any attribute compound read from the tree.
  let ancestor: ((s: CodeState) => boolean) | undefined
  const where = new RegExp(`^:where\\((${ATTRIBUTE})\\) `).exec(selector)
  if (where) {
    const slot = /^\[data-slot="([a-z-]+)"\]$/.exec(where[1]!)?.[1]
    const test = slot ? ANCESTOR_SLOTS[slot] : undefined
    const cond = composition ? compoundTest(where[1]!) : undefined
    if (!test && !cond) return { unsupported: rule.selector }
    // In a composed tree the ancestor is read from the tree; otherwise from the flag.
    ancestor = cond ? (s) => (s.element ? ancestors(s.element).some(cond.test) : !!test?.(s)) : test
    selector = selector.slice(where[0].length)
  }
  // Child rules (`*:` variants): `:is(.owner > *)<conditions on the child>`.
  let owner: Matcher["owner"] = "self"
  // Composition: conditions on the owner itself (`:is(.owner:focus *)`, `:is(.owner[data-a="v"] > *)`),
  // read on the parent or the ancestor that carries the owner class (Step 6e-3).
  let ownerCondition: ReturnType<typeof compoundTest>
  // Dark child rules (`dark:*:` variants, Step 6f-1a): `:is(.owner:is(.dark *) > *)…`. The color mode
  // is document-wide, so the condition is read on the child with the same specificity.
  let darkOwner = ""
  if (selector.startsWith(":is(.")) {
    const inner = leadingClass(selector.slice(4))
    if (inner?.rest.startsWith(":is(.dark *) > *)")) {
      inner.rest = inner.rest.slice(":is(.dark *)".length)
      darkOwner = ":is(.dark *)"
    }
    const conditioned = composition && inner ? /^((?:\[[^\]]+\]|:focus(?![-\w])|:not\(\[[^\]]+\]\))+)( \*\)| > \*\))/.exec(inner.rest) : null
    if (conditioned && inner) {
      ownerCondition = compoundTest(conditioned[1]!)
      if (!ownerCondition) return { unsupported: rule.selector }
      inner.rest = inner.rest.slice(conditioned[1]!.length)
    }
    // Descendant rules (`**:` variants, composition): `:is(.owner *)<conditions on the descendant>`.
    const descendant = composition && inner?.rest.startsWith(" *)")
    if (!inner || (!inner.rest.startsWith(" > *)") && !descendant)) return { unsupported: rule.selector }
    owner = descendant ? "ancestor" : "parent"
    selector = `.${inner.cls.replace(/[^A-Za-z0-9_-]/g, (c) => `\\${c}`)}${inner.rest.slice(descendant ? 3 : 5)}${darkOwner}`
  }
  const lead = leadingClass(selector)
  if (!lead) return { unsupported: rule.selector }
  let rest = lead.rest
  let target: Target = "root"
  let elements = 0
  let classes = 1
  if (rest.endsWith("::after")) {
    rest = rest.slice(0, -7)
    target = "after"
    elements++
  } else if (before && rest.endsWith("::before")) {
    rest = rest.slice(0, -8)
    target = "before"
    elements++
  }
  // Pseudo-elements of form controls: the placeholder text and the file selector button.
  for (const [pseudo, t] of [["::placeholder", "placeholder"], ["::file-selector-button", "file"]] as const) {
    if (rest.endsWith(pseudo)) {
      rest = rest.slice(0, -pseudo.length)
      target = t
      elements++
    }
  }
  const icon = " svg:not([class*='size-'])"
  if (rest.endsWith(icon)) {
    rest = rest.slice(0, -icon.length)
    target = "icon"
    elements++
    classes++
  } else if (rest.endsWith(" > svg")) {
    // Direct svg children (Badge [&>svg]).
    rest = rest.slice(0, -6)
    target = "icon"
    elements++
  } else if (rest.endsWith(" svg")) {
    rest = rest.slice(0, -4)
    target = "icon"
    elements++
  }
  // Composition child targets: `.owner<conditions on the owner> > X`, the rule of the owner's children X.
  const child = composition ? topLevel(rest, " > ") : -1
  if (child >= 0) {
    const right = compoundTest(rest.slice(child + 3))
    const left = matcherFor({ ...rule, selector: `.${lead.cls.replace(/[^A-Za-z0-9_-]/g, (c) => `\\${c}`)}${rest.slice(0, child)}` }, media, composition, before, relations)
    if (!right || "unsupported" in left || target !== "root") return { unsupported: rule.selector }
    return {
      cls: lead.cls,
      owner: "parent",
      target,
      specificity: [0, left.specificity[1] + right.spec[0], left.specificity[2] + right.spec[1]],
      test: (s) => !!s.element?.parent && (!ancestor || ancestor(s)) && left.test({ ...s, element: s.element.parent }) && right.test(s.element),
    }
  }
  // Composition descendant targets: `.owner<conditions on the owner> X`, the rule of the owner's
  // descendants X (Tailwind `[&_X]:`). Without this reading the trailing compound would be read
  // on the element itself.
  const descendant = composition && target === "root" ? topLevel(rest, " ") : -1
  if (descendant >= 0) {
    const right = compoundTest(rest.slice(descendant + 1))
    const left = matcherFor({ ...rule, selector: `.${lead.cls.replace(/[^A-Za-z0-9_-]/g, (c) => `\\${c}`)}${rest.slice(0, descendant)}` }, media, composition, before, relations)
    if (!right || "unsupported" in left) return { unsupported: rule.selector }
    return {
      cls: lead.cls,
      owner: "ancestor",
      target,
      specificity: [0, left.specificity[1] + right.spec[0], left.specificity[2] + right.spec[1]],
      test: (s) => !!s.element && (!ancestor || ancestor(s)) && right.test(s.element) && ancestors(s.element).some((a) => a.classes.has(lead.cls) && left.test({ ...s, element: a })),
    }
  }
  const tests: ((s: CodeState) => boolean)[] = []
  // Named groups first: their inner condition may look like a flag fragment (group-data-horizontal/…).
  const structural = (entries: typeof STRUCTURAL) => {
    for (const [pattern, weight, el, factory] of entries) {
      let m: RegExpExecArray | null
      while ((m = pattern.exec(rest))) {
        const test = factory(m)
        if (!test) return false
        rest = rest.slice(0, m.index) + rest.slice(m.index + m[0].length)
        tests.push((s) => !!s.element && test(s.element))
        classes += weight
        elements += el
      }
    }
    return true
  }
  // Composition reads every named group and nested :has() itself; standalone keeps the structural reading.
  if (composition) {
    const left = compositionFragments(rest, (test, spec) => {
      tests.push((s) => !!s.element && test(s.element))
      classes += spec[0]
      elements += spec[1]
    }, relations)
    if (left === undefined) return { unsupported: rule.selector }
    rest = left
  } else if (!structural(STRUCTURAL.slice(0, 1))) return { unsupported: rule.selector }
  for (const [fragment, weight, el, test] of CONDITIONS) {
    // In a composed tree, element states are the element's own (the focused control, a disabled
    // input); pointer and color-mode conditions stay document-wide.
    const local = composition ? ELEMENT_LOCAL[fragment] : undefined
    while (rest.includes(fragment)) {
      rest = rest.replace(fragment, "")
      tests.push(local ? (s) => (s.element ? local(s.element) : test(s)) : test)
      classes += weight
      elements += el
    }
  }
  if (!structural(STRUCTURAL.slice(1))) return { unsupported: rule.selector }
  // Composition: a remaining compound on the element itself (`*:data-slot:` attribute presence).
  const remaining = composition && rest.trim() ? compoundTest(rest) : undefined
  if (remaining) {
    tests.push((s) => !!s.element && remaining.test(s.element))
    classes += remaining.spec[0]
    elements += remaining.spec[1]
    rest = ""
  }
  if (rest.trim()) return { unsupported: rule.selector }
  for (const at of rule.atRules) {
    if (at !== "media (hover: hover)" && !at.startsWith("supports (color: color-mix(") && !media.includes(at)) return { unsupported: `@${at} ${rule.selector}` }
  }
  if (ownerCondition) {
    const cond = ownerCondition
    classes += cond.spec[0]
    elements += cond.spec[1]
    tests.push((s) => !!s.element && (owner === "parent" ? !!s.element.parent && cond.test(s.element.parent) : ancestors(s.element).some((a) => a.classes.has(lead.cls) && cond.test(a))))
  }
  return {
    cls: lead.cls,
    owner,
    target,
    specificity: [0, classes, elements],
    test: (s) => (!ancestor || ancestor(s)) && tests.every((t) => t(s)),
  }
}

const SIDES = ["top", "right", "bottom", "left"]
const compare = (a: [number, number, number], b: [number, number, number]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
type Winner = { spec: [number, number, number]; order: number; value: string; important: boolean }
const IMPORTANT = /\s*!important$/

/** Cascade order: importance, then specificity, then rule order. Values are stored without `!important`. */
/** One value (not a per-side list), `!important` aside: a shorthand that sets every side or corner alike. */
const single = (raw: string) => topLevel(raw.replace(IMPORTANT, ""), " ") < 0

/** Whether `a` wins over `b` in the cascade: importance, then specificity, then rule order. */
const beats = (a: Omit<Winner, "value">, b: Omit<Winner, "value">) => (a.important && !b.important) || (a.important === b.important && (compare(a.spec, b.spec) > 0 || (compare(a.spec, b.spec) === 0 && a.order > b.order)))

function offer(winners: Map<string, Winner>, prop: string, raw: string, spec: [number, number, number], order: number) {
  const important = IMPORTANT.test(raw)
  const value = important ? raw.replace(IMPORTANT, "") : raw
  const current = winners.get(prop)
  const next = { spec, order, value, important }
  if (!current || beats(next, current)) winners.set(prop, next)
}

/**
 * The inline padding sides per direction: the logical side (ps-, pe-) against the physical one
 * (pl-, pr-) it maps to, by the cascade, as `padding-inline-start@ltr` and so on (found in Chromium,
 * OI-014: pr-8 against p-0!, px-2.5 against a later ps-2).
 */
function inlineSides(w: Map<string, Winner>) {
  const better = (a?: Winner, b?: Winner) => (!a ? b : !b ? a : beats(b, a) ? b : a)
  for (const [dir, start, end] of [["ltr", "left", "right"], ["rtl", "right", "left"]] as const) {
    for (const [side, physical] of [["start", start], ["end", end]] as const) {
      const w2 = better(w.get(`padding-inline-${side}`), w.get(`padding-${physical}`))
      if (w2) w.set(`padding-inline-${side}@${dir}`, w2)
    }
  }
}

export interface Computed {
  /** Winning raw value per CSS property, per target. */
  declarations: Record<Target, Map<string, string>>
}

export interface Cascade {
  /** Reference evaluation: every rule against the classes and state (a single-element component). */
  compute: (classes: readonly string[], state: CodeState) => Computed
  /** Indices of the rules whose class is among `classes` (state-independent), in rule order. */
  candidates: (classes: readonly string[]) => number[]
  /** Candidate rules of one element of a multi-element component: its own rules and its parent's child rules. */
  candidatesFor: (element: ElementContext) => number[]
  /** Indices of the candidate rules that apply in `state`, in rule order. */
  applicable: (candidates: readonly number[], state: CodeState) => number[]
  /** The computed declarations of exactly these applicable rules (same cascade as `compute`). */
  fromApplicable: (applicable: readonly number[]) => Computed
  unsupported: string[]
  /** Some rule belongs to an ancestor's class list (`**:`): an element's candidates depend on every ancestor. */
  descendantRules: boolean
}

/**
 * Splits a selector list at top-level commas (commas inside parentheses belong to their function).
 * An escaped character belongs to its identifier: Tailwind escapes the commas and parentheses of
 * arbitrary values and variants in class names (`.transition-\[color\,box-shadow\]`, DSC-143).
 */
export function selectorAlternatives(selector: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i]
    if (c === "\\") i++
    else if (c === "(") depth++
    else if (c === ")") depth--
    else if (c === "," && depth === 0) {
      out.push(selector.slice(start, i).trim())
      start = i + 1
    }
  }
  out.push(selector.slice(start).trim())
  return out
}

/**
 * A selector that opens with `:is(.c:where(…), .c:where(…))` and continues (shadcn's custom variants
 * such as data-active stacked with :hover or :focus, Step 6e-7) as one selector per alternative:
 * `.c:where(…)…`. Only when every alternative is the same class followed by zero-specificity
 * `:where()` groups, so each distributed selector keeps the original specificity; otherwise the
 * selector is returned unchanged.
 */
export function distributeLeadingIs(selector: string): string[] {
  if (!selector.startsWith(":is(")) return [selector]
  let depth = 0
  let end = -1
  for (let i = 3; i < selector.length; i++) {
    if (selector[i] === "(") depth++
    else if (selector[i] === ")" && --depth === 0) {
      end = i
      break
    }
  }
  const rest = selector.slice(end + 1)
  if (end < 0 || !rest) return [selector]
  const inner = selectorAlternatives(selector.slice(4, end))
  const classOf = (s: string) => /^(\.(?:\\.|[^\s.:[\\(>+~])+)((?::where\((?:[^()]|\([^()]*\))*\))+)$/.exec(s)?.[1]
  const cls = inner.map(classOf)
  if (inner.length < 2 || cls.some((c) => !c || c !== cls[0])) return [selector]
  return inner.map((s) => s + rest)
}

/** Index of the first `token` outside parentheses, or -1. */
function topLevel(s: string, token: string): number {
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    if (depth === 0 && s.startsWith(token, i)) return i
    if (s[i] === "(") depth++
    else if (s[i] === ")") depth--
  }
  return -1
}

export function createCascade(css: CompiledCss, options: { media?: readonly string[]; composition?: boolean; before?: boolean; relations?: boolean } = {}): Cascade {
  const unsupported: string[] = []
  const matchers: { rule: CssRule; m: Matcher }[] = []
  for (const rule of css.rules) {
    // A selector list applies when any alternative matches; each alternative is its own matcher
    // over the same declarations and rule order, with its own specificity.
    for (const selector of selectorAlternatives(rule.selector).flatMap(distributeLeadingIs)) {
      const m = matcherFor({ ...rule, selector }, options.media, options.composition, options.before, options.relations)
      if ("unsupported" in m) unsupported.push(m.unsupported)
      else matchers.push({ rule, m })
    }
  }
  // Rule order and specificity decide exactly as in `compute`: applicable rules are visited in
  // rule order and a later rule wins only on greater specificity or equal specificity.
  const fromApplicable = (applicable: readonly number[]): Computed => {
    const winners: Record<Target, Map<string, Winner>> = { root: new Map(), icon: new Map(), before: new Map(), after: new Map(), placeholder: new Map(), file: new Map() }
    for (const i of applicable) {
      const { rule, m } = matchers[i]!
      for (const [prop, value] of rule.declarations) {
        offer(winners[m.target], prop, value, m.specificity, rule.order)
        // The border-width shorthand also sets each side: per-side winners follow the cascade (a
        // later or more specific border-0 overrides an earlier border-b).
        if (prop === "border-width" && single(value)) for (const side of SIDES) offer(winners[m.target], `border-${side}-width`, value, m.specificity, rule.order)
        // Likewise the padding shorthand sets the inline and block paddings and each of their sides: a
        // more specific p-0 (a parent's child variant, Step 6f-1a) overrides an element's own px-3 and
        // py-2, and their sides (found in Chromium, OI-014).
        if (prop === "padding" && single(value)) for (const p of ["padding-inline", "padding-block", "padding-inline-start", "padding-inline-end", "padding-left", "padding-right", "padding-top", "padding-bottom"]) offer(winners[m.target], p, value, m.specificity, rule.order)
        // The border color sets each side's color: a later border-t-transparent overrides the top only.
        if (prop === "border-color" && single(value)) for (const side of SIDES) offer(winners[m.target], `border-${side}-color`, value, m.specificity, rule.order)
        // The radius shorthand sets each corner: a later or more specific rounded-none overrides an
        // earlier rounded-l-* (Calendar's selected day, found in Chromium, OI-014).
        if (prop === "border-radius" && single(value)) for (const corner of ["top-left", "top-right", "bottom-right", "bottom-left"]) offer(winners[m.target], `border-${corner}-radius`, value, m.specificity, rule.order)
        // The inline shorthand sets both inline sides: a later px-2 overrides an earlier ps-3.
        if (prop === "padding-inline" && single(value)) for (const side of ["inline-start", "inline-end", "left", "right"]) offer(winners[m.target], `padding-${side}`, value, m.specificity, rule.order)
        // The block shorthand also sets each block side: a later or more specific py-2.5 overrides an
        // earlier pb-2 of equal specificity (Code Block's content, Step 6f-2).
        if (prop === "padding-block" && single(value)) for (const side of ["top", "bottom"]) offer(winners[m.target], `padding-${side}`, value, m.specificity, rule.order)
      }
    }
    for (const w of Object.values(winners)) inlineSides(w)
    const values = (w: Map<string, Winner>) => new Map([...w].map(([k, v]) => [k, v.value]))
    return { declarations: { root: values(winners.root), icon: values(winners.icon), before: values(winners.before), after: values(winners.after), placeholder: values(winners.placeholder), file: values(winners.file) } }
  }
  const candidates = (classes: readonly string[]) => {
    const active = new Set(classes)
    return matchers.flatMap(({ m }, i) => (m.owner === "self" && active.has(m.cls) ? [i] : []))
  }
  const applicable = (c: readonly number[], state: CodeState) => c.filter((i) => matchers[i]!.m.test(state))
  return {
    unsupported: [...new Set(unsupported)].sort(),
    compute: (classes, state) => fromApplicable(applicable(candidates(classes), state)),
    candidates,
    candidatesFor: (element) =>
      matchers.flatMap(({ m }, i) => ((m.owner === "ancestor" ? ancestors(element).some((a) => a.classes.has(m.cls)) : (m.owner === "self" ? element.classes : element.parent?.classes)?.has(m.cls)) ? [i] : [])),
    descendantRules: matchers.some(({ m }) => m.owner === "ancestor"),
    applicable,
    fromApplicable,
  }
}
