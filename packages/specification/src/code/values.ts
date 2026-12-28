// Evaluates the CSS value forms Tailwind generates for Button: var() with fallbacks, calc(),
// min()/max(), color-mix(), oklch(), lengths, numbers and percentages. Anything else is an
// explicit error; nothing is guessed.

import { mix, type Color } from "@shadgentic/tokens"
import { parseCssValue } from "@shadgentic/tokens"

export type CssVal =
  | { kind: "color"; color: Color }
  | { kind: "length"; px: number }
  | { kind: "number"; n: number }
  | { kind: "percent"; p: number }
  | { kind: "keyword"; k: string }

export interface Evaluated {
  value?: CssVal
  /** Custom properties the value depends on (design variables only; see `isDesignVar`). */
  refs: string[]
  /** Operations beyond a plain reference: "calc", "min", "max", "color-mix". */
  ops: string[]
  error?: string
}

export interface Env {
  vars: ReadonlyMap<string, string>
  isDesignVar: (name: string) => boolean
  rootFontSizePx: number
}

class EvalError extends Error {}

function splitTop(s: string, sep: "," | " "): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ""
  for (const c of s) {
    if (c === "(") depth++
    if (c === ")") depth--
    if (depth === 0 && (sep === "," ? c === "," : /\s/.test(c))) {
      if (cur.trim() || sep === ",") out.push(cur.trim())
      cur = ""
    } else cur += c
  }
  if (cur.trim() || sep === ",") out.push(cur.trim())
  return sep === " " ? out.filter(Boolean) : out
}

function fn(term: string): { name: string; args: string } | undefined {
  const m = /^([a-z-]+)\((.*)\)$/s.exec(term.trim())
  return m ? { name: m[1]!, args: m[2]! } : undefined
}

export function evaluate(raw: string, env: Env): Evaluated {
  const refs = new Set<string>()
  const ops = new Set<string>()
  const seen: string[] = []
  // Tailwind's rounded-full is calc(infinity * 1px): rendered as a full radius, but no finite
  // length. Equivalence with a finite contract value (9999 px) is not decided here.
  if (/\binfinity\b/.test(raw)) return { refs: [], ops: [], error: "infinite length (calc(infinity * 1px), a full radius); equivalence with a finite value is not decided" }

  const lookup = (name: string, fallback: string | undefined): CssVal => {
    if (seen.includes(name)) throw new EvalError(`cycle through ${name}`)
    const value = env.vars.get(name)
    if (value === undefined || value === "") {
      if (fallback === undefined) throw new EvalError(`${name} is not defined`)
      return term(fallback)
    }
    if (env.isDesignVar(name)) refs.add(name)
    seen.push(name)
    const v = term(value)
    seen.pop()
    return v
  }

  const length = (n: number, unit: string): CssVal => {
    if (unit === "px") return { kind: "length", px: n }
    if (unit === "rem") return { kind: "length", px: n * env.rootFontSizePx }
    if (unit === "%") return { kind: "percent", p: n }
    if (unit === "") return { kind: "number", n }
    throw new EvalError(`unsupported unit ${unit}`)
  }

  const term = (t: string): CssVal => {
    t = t.trim()
    const parts = splitTop(t, " ")
    if (parts.length !== 1) throw new EvalError(`unsupported value list "${t}"`)
    const num = /^(-?\d*\.?\d+)(px|rem|%)?$/.exec(t)
    if (num) return length(Number(num[1]), num[2] ?? "")
    if (t === "transparent") return { kind: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 0 } }
    if (/^[a-z-]+$/.test(t)) return { kind: "keyword", k: t }
    const f = fn(t)
    if (!f) {
      const parsed = parseCssValue(t)
      if (parsed.ok && parsed.value.type === "color") return { kind: "color", color: parsed.value.color }
      throw new EvalError(`unsupported value "${t}"`)
    }
    if (f.name === "var") {
      const [name, ...fb] = splitTop(f.args, ",")
      return lookup(name!, fb.length ? fb.join(",") : undefined)
    }
    if (f.name === "calc") {
      ops.add("calc")
      return calc(f.args)
    }
    if (f.name === "min" || f.name === "max") {
      ops.add(f.name)
      const values = splitTop(f.args, ",").map(term)
      if (!values.every((v) => v.kind === "length")) throw new EvalError(`${f.name}() needs lengths`)
      const px = values.map((v) => (v as { px: number }).px)
      return { kind: "length", px: f.name === "min" ? Math.min(...px) : Math.max(...px) }
    }
    if (f.name === "color-mix") {
      ops.add("color-mix")
      const [space, a, b] = splitTop(f.args, ",")
      const sp = /^in (oklab|oklch|srgb)$/.exec(space!.trim())
      if (!sp) throw new EvalError(`unsupported color-mix space "${space}"`)
      const operand = (s: string) => {
        const p = splitTop(s, " ")
        // The amount may be a variable (Tailwind's opacity scale: var(--base-opacity-50)).
        const amount = p.length === 2 ? term(p[1]!) : undefined
        if (amount && amount.kind !== "percent") throw new EvalError(`bad color-mix operand "${s}"`)
        const c = term(p[0]!)
        if (c.kind !== "color") throw new EvalError("color-mix operand is not a color")
        return { color: c.color, p: amount ? (amount as { p: number }).p / 100 : undefined }
      }
      const x = operand(a!)
      const y = operand(b!)
      // CSS Color 5: missing percentages complement each other; both missing means 50/50.
      const p1 = x.p ?? (y.p !== undefined ? 1 - y.p : 0.5)
      const p2 = y.p ?? 1 - p1
      if (Math.abs(p1 + p2 - 1) > 1e-12) throw new EvalError("color-mix percentages that do not sum to 100% are not supported")
      return { kind: "color", color: mix(sp[1] as "oklab", x.color, y.color, p1) }
    }
    const parsed = parseCssValue(t)
    if (parsed.ok && parsed.value.type === "color") return { kind: "color", color: parsed.value.color }
    throw new EvalError(`unsupported function ${f.name}()`)
  }

  // calc(): + - * / with lengths, numbers and percentages; recursive descent.
  const calc = (expr: string): CssVal => {
    const tokens = expr.match(/var\((?:[^()]|\([^()]*\))*\)|[a-z-]+\((?:[^()]|\([^()]*\))*\)|-?\d*\.?\d+(?:px|rem|%)?|[()+\-*/]/g) ?? []
    let i = 0
    const primary = (): CssVal => {
      const t = tokens[i++]
      if (t === "(") {
        const v = sum()
        i++
        return v
      }
      if (t === undefined) throw new EvalError("bad calc()")
      return term(t)
    }
    const product = (): CssVal => {
      let v = primary()
      while (tokens[i] === "*" || tokens[i] === "/") {
        const op = tokens[i++]
        const w = primary()
        const scale = (len: CssVal, n: CssVal) => {
          if (n.kind !== "number") throw new EvalError("calc() multiplies by numbers only")
          if (len.kind === "length") return { kind: "length", px: op === "*" ? len.px * n.n : len.px / n.n } as CssVal
          if (len.kind === "number") return { kind: "number", n: op === "*" ? len.n * n.n : len.n / n.n } as CssVal
          throw new EvalError("unsupported calc() operand")
        }
        v = w.kind === "number" ? scale(v, w) : op === "*" ? scale(w, v) : (() => { throw new EvalError("division by a length") })()
      }
      return v
    }
    const sum = (): CssVal => {
      let v = product()
      while (tokens[i] === "+" || tokens[i] === "-") {
        const op = tokens[i++]
        const w = product()
        if (v.kind !== w.kind || (v.kind !== "length" && v.kind !== "number")) throw new EvalError("calc() adds mismatched values")
        v = v.kind === "length" ? { kind: "length", px: op === "+" ? v.px + (w as { px: number }).px : v.px - (w as { px: number }).px } : { kind: "number", n: op === "+" ? v.n + (w as { n: number }).n : v.n - (w as { n: number }).n }
      }
      return v
    }
    const v = sum()
    if (i !== tokens.length) throw new EvalError(`unparsed calc() "${expr}"`)
    return v
  }

  try {
    return { value: term(raw), refs: [...refs].sort(), ops: [...ops].sort() }
  } catch (e) {
    if (!(e instanceof EvalError)) throw e
    return { refs: [...refs].sort(), ops: [...ops].sort(), error: e.message }
  }
}
